import type { KeyObject } from 'node:crypto';
import { consumeExpertV11, requireExpertV11 } from './saju-expert-v11-consumption.js';
import { ExpertV11FoundationArchive } from './saju-expert-v11-foundation-archive.js';
import {
  ExpertV11FoundationPostgres, expertV11FoundationSchema as schema, type ExpertV11Job,
} from './saju-expert-v11-foundation-postgres.js';
import {
  createExpertV11TestTrustRegistry, signExpertV11Issuance, verifyAndSignExpertV11Manifest, verifyExpertV11Issuance,
  type ExpertV11Issuance, type ExpertV11Issuer, type ExpertV11Purchase, type ExpertV11TestTrustRegistry,
} from './saju-expert-v11-issuance.js';
import {
  encryptExpertV11Narrative, expertV11NarrativeBindings, openExpertV11Narrative, planExpertV11Narrative,
  writeExpertV11SyntheticNarrative,
} from './saju-expert-v11-narrative.js';
import { expertV11Digest, type Engine, type ExpertV11Binding, type Trust } from './saju-expert-v11-service-adapter.js';
import type { SajuNarrativeArtifactKeyProviderV1 } from './saju-narrative-artifact-crypto-v1.js';

type Boundary = 'claimed' | 'engine-verified' | 'archive-partial' | 'archive-committed'
  | 'before-dispatch' | 'during-dispatch' | 'artifact-committed' | 'cost-settled' | 'ready';
type Identity = { userId: string; subjectId: string };
type Scope = Awaited<ReturnType<ExpertV11FoundationPostgres['authority']>>;
const artifactIdentity = (binding: ExpertV11Binding, purchase: ExpertV11Purchase, groundingHash: string) => ({
  subjectId: binding.subjectId, readingId: binding.readingId, originatingGrantId: binding.grantId,
  artifactId: binding.attemptId, target: binding.target, editionRef: purchase.editionRef, sourcePayloadHash: groundingHash,
});

export class ExpertV11FoundationWorker {
  private readonly archive: ExpertV11FoundationArchive;
  private readonly registry: ExpertV11TestTrustRegistry;

  constructor(private readonly db: ExpertV11FoundationPostgres, private readonly config: {
    engine: Engine; trust: Trust; issuer: ExpertV11Issuer; engineSigningKey: KeyObject;
    keys: SajuNarrativeArtifactKeyProviderV1; leaseMs?: number;
    checkpoint?: (boundary: Boundary, job: ExpertV11Job) => Promise<void>;
  }) {
    this.registry = createExpertV11TestTrustRegistry({ engine: config.trust, issuer: config.issuer });
    this.archive = new ExpertV11FoundationArchive(config.keys);
  }

  private archiveScope(scope: Scope) {
    return { ...scope, engine: this.config.engine, trust: this.config.trust, issuer: this.config.issuer, registry: this.registry };
  }

  private async useArchive<T>(job: ExpertV11Job, fn: (
    scope: ReturnType<ExpertV11FoundationWorker['archiveScope']>,
    reader: NonNullable<Awaited<ReturnType<ExpertV11FoundationArchive['open']>>>) => Promise<T>) {
    return this.db.transaction(async c => {
      const scope = this.archiveScope(await this.db.authority(c, job));
      const reader = await this.archive.open(c, scope);
      requireExpertV11(reader, 'EXPERT_V11_ARCHIVE_MISSING');
      return fn(scope, reader);
    });
  }

  async runOnce() {
    return this.db.withWorkerSlot(async () => {
      const job = await this.db.claim(this.config.leaseMs ?? 180_000);
      if (!job) return 'idle';
      return this.runClaimed(job);
    });
  }

  private async runClaimed(job: ExpertV11Job) {
    const started = performance.now();
    delete this.lastRunMetrics;
    const checkpoint = (boundary: Boundary) => this.config.checkpoint?.(boundary, job);
    await checkpoint('claimed');
    const { scope, existing, dispatch, artifact } = await this.db.transaction(async c => {
      const scope = this.archiveScope(await this.db.authority(c, job));
      await this.db.fence(c, job);
      const existing = await this.archive.open(c, scope);
      const dispatch = await c.query(`select state from ${schema}.dispatch where job_id=$1`, [job.id]);
      const artifact = await c.query(`select issuance,encrypted from ${schema}.artifact where job_id=$1`, [job.id]);
      return { scope, existing: existing !== undefined, dispatch: dispatch.rows[0]?.state as unknown, artifact: artifact.rows[0] };
    }).catch(async (error: unknown) => {
      if (!(error instanceof Error) || !['EXPERT_V11_CURRENT_PURCHASE_REQUIRED', 'EXPERT_V11_PAIR_CONSENT_REQUIRED',
        'EXPERT_V11_BIRTH_REVISION_UNAVAILABLE'].includes(error.message)) throw error;
      await this.db.transaction(c => this.db.finish(c, job, 'denied'));
      return { scope: undefined, existing: false, dispatch: undefined, artifact: undefined };
    });
    if (!scope) return 'denied';
    if ((dispatch === 'observed' || dispatch === 'settled') && artifact) {
      await this.useArchive(job, (opened, reader) => this.checkArtifact(opened, reader, artifact));
      return this.complete(job, checkpoint);
    }
    if (dispatch !== undefined || artifact) {
      await this.db.transaction(c => this.db.finish(c, job, 'held'));
      return 'held';
    }
    if (!existing) {
      const start = performance.now();
      const generated = scope.engine.generateSyntheticDelivery(scope.request, scope.trust, this.config.engineSigningKey);
      const generatedMs = performance.now() - start;
      const manifest = verifyAndSignExpertV11Manifest({ ...scope, ...generated });
      const verifiedMs = performance.now() - start - generatedMs;
      await checkpoint('engine-verified');
      const data = await this.archive.prepare(scope, manifest, generated.archive, generated.delivery);
      await this.db.transaction(async c => {
        const current = await this.db.authority(c, job);
        requireExpertV11(expertV11Digest(current.purchase) === expertV11Digest(scope.purchase)
          && expertV11Digest(current.request) === expertV11Digest(scope.request), 'EXPERT_V11_ARCHIVE_SCOPE_CHANGED');
        await this.db.fence(c, job);
        await this.archive.insert(c, scope, data, async () => { await checkpoint('archive-partial'); });
      });
      await checkpoint('archive-committed');
      // Aggregate measurement only. The private archive and user identities stay in storage.
      this.lastRunMetrics = { ...data.metrics, generatedMs, verifiedMs, archiveReadyMs: performance.now() - start,
        peakRssKiB: process.resourceUsage().maxRSS };
    }
    const selectionStart = performance.now();
    let selectedPackets = 0, selectedBytes = 0;
    const { source, manifest, receipt } = await this.useArchive(job, async (opened, reader) => ({
      source: await consumeExpertV11({ ...opened, ...reader, async readPacket(hash) {
        const packet = await reader.readPacket(hash);
        if (packet !== undefined) { selectedPackets++; selectedBytes += Buffer.byteLength(JSON.stringify(packet)); }
        return packet;
      } }), manifest: reader.manifest, receipt: reader.receipt,
    }));
    if (this.lastRunMetrics) Object.assign(this.lastRunMetrics, { selectedPackets, selectedBytes,
      selectedMs: performance.now() - selectionStart });
    const plan = planExpertV11Narrative(source);
    await checkpoint('before-dispatch');
    await this.db.transaction(async c => {
      await this.db.authority(c, job);
      await this.db.fence(c, job);
      await c.query(`insert into ${schema}.dispatch(job_id,attempt_hash,state) values($1,$2,'unknown')`,
        [job.id, expertV11Digest({ localSyntheticAttempt: job.id })]);
    });
    await checkpoint('during-dispatch');
    const body = writeExpertV11SyntheticNarrative(source, plan);
    const artifactBinding = expertV11NarrativeBindings(source, plan, body);
    const issuance = signExpertV11Issuance({ ...scope, manifest, receipt, artifact: artifactBinding });
    const encrypted = await encryptExpertV11Narrative({ body, keys: this.config.keys,
      identity: artifactIdentity(scope.binding, scope.purchase, artifactBinding.groundingHash) });
    await this.db.transaction(async c => {
      await this.db.authority(c, job);
      await this.db.fence(c, job);
      await c.query(`insert into ${schema}.artifact(job_id, encrypted, issuance) values($1,$2,$3)`,
        [job.id, JSON.stringify(encrypted), JSON.stringify(issuance)]);
      const observed = await c.query(`update ${schema}.dispatch set state='observed' where job_id=$1 and state='unknown'`, [job.id]);
      requireExpertV11(observed.rowCount === 1, 'EXPERT_V11_DISPATCH_FENCE');
    });
    await checkpoint('artifact-committed');
    const completed = await this.complete(job, checkpoint);
    if (this.lastRunMetrics) Object.assign(this.lastRunMetrics, { endToEndMs: performance.now() - started,
      peakRssKiB: process.resourceUsage().maxRSS });
    return completed;
  }

  lastRunMetrics?: { packets: number; maxPacketBytes: number; rawBytes: number; compressedRawBytes: number;
    encryptedPacketBytes: number; encryptedRawBytes: number; generatedMs: number; verifiedMs: number;
    archiveReadyMs: number; peakRssKiB: number; selectedPackets?: number; selectedBytes?: number;
    selectedMs?: number; endToEndMs?: number };

  private async complete(job: ExpertV11Job, checkpoint: (boundary: Boundary) => Promise<void> | undefined) {
    await this.db.transaction(async c => {
      await this.db.authority(c, job);
      await this.db.fence(c, job);
      const settled = await c.query(`update ${schema}.dispatch set state='settled'
        where job_id=$1 and state in ('observed','settled')`, [job.id]);
      requireExpertV11(settled.rowCount === 1, 'EXPERT_V11_DISPATCH_FENCE');
    });
    await checkpoint('cost-settled');
    await this.db.transaction(async c => { await this.db.authority(c, job); await this.db.finish(c, job, 'ready'); });
    await checkpoint('ready');
    return 'ready';
  }

  private async checkArtifact(scope: ReturnType<ExpertV11FoundationWorker['archiveScope']>,
    reader: { manifest: ExpertV11ManifestFromArchive; receipt: ReceiptFromArchive },
    row: { encrypted: Parameters<typeof openExpertV11Narrative>[0]['encrypted']; issuance: ExpertV11Issuance }) {
    const { manifest, receipt } = reader;
    const { artifactHash, planHash, renderHash, groundingHash } = row.issuance.payload;
    verifyExpertV11Issuance({ ...scope, manifest, receipt,
      artifact: { artifactHash, planHash, renderHash, groundingHash } }, row.issuance);
    return openExpertV11Narrative({ artifactHash, encrypted: row.encrypted, keys: this.config.keys,
      identity: artifactIdentity(scope.binding, scope.purchase, groundingHash) });
  }

  async read(identity: Identity, id: string) {
    return this.db.transaction(async c => {
      const { job, scope } = await this.db.owned(c, identity, id);
      requireExpertV11(job.state === 'ready', 'EXPERT_V11_ARTIFACT_NOT_READY');
      const opened = this.archiveScope(scope);
      const reader = await this.archive.open(c, opened);
      const { rows: [row] } = await c.query(`select encrypted,issuance from ${schema}.artifact where job_id=$1`, [id]);
      requireExpertV11(reader && row, 'EXPERT_V11_ARTIFACT_MISSING');
      return this.checkArtifact(opened, reader, row);
    });
  }

  async evidence(identity: Identity, id: string, evidenceId: string) {
    return this.db.transaction(async c => {
      const { job, scope } = await this.db.owned(c, identity, id);
      requireExpertV11(job.state === 'ready', 'EXPERT_V11_ARTIFACT_NOT_READY');
      const opened = this.archiveScope(scope);
      const reader = await this.archive.open(c, opened);
      requireExpertV11(reader, 'EXPERT_V11_ARCHIVE_MISSING');
      const source = await consumeExpertV11({ ...opened, ...reader });
      const entry = source.evidence.find(item => item.id === evidenceId);
      requireExpertV11(entry, 'EXPERT_V11_EVIDENCE_OUTSIDE_SELECTION');
      const archive = await reader.openRaw();
      return { evidence: entry, value: opened.engine.resolveField(archive.raw, entry.ref, entry.archiveHash) };
    });
  }

  async replayArchive(identity: Identity, id: string) {
    return this.db.transaction(async c => {
      const { scope } = await this.db.owned(c, identity, id);
      const reader = await this.archive.open(c, this.archiveScope(scope));
      requireExpertV11(reader, 'EXPERT_V11_ARCHIVE_MISSING');
      return reader.replay();
    });
  }
}

type ArchiveReader = NonNullable<Awaited<ReturnType<ExpertV11FoundationArchive['open']>>>;
type ExpertV11ManifestFromArchive = ArchiveReader['manifest'];
type ReceiptFromArchive = ArchiveReader['receipt'];

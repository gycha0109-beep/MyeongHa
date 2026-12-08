import { exportExpertV11EvaluationFixture } from '../../../scripts/local/expert-v11-evaluation-fixture.js';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { SAJU_EXPERT_V11_COMMIT, SAJU_EXPERT_V11_PRODUCTS } from '../../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import {
  EXPERT_V11_DELIVERY_VERSION, expertV11Digest, loadPinnedExpertV11, pinnedExpertV11Root,
  verifyExpertV11DeliveryForContract, type Request,
} from './saju-expert-v11-service-adapter.js';
import {
  admitExpertV11Period, admitExpertV11Product, consumeExpertV11, type ExpertV11Product,
} from './saju-expert-v11-consumption.js';
import {
  encryptExpertV11Narrative, expertV11NarrativeBindings, openExpertV11Narrative, planExpertV11Narrative,
  validateExpertV11Narrative, writeExpertV11SyntheticNarrative,
} from './saju-expert-v11-narrative.js';
import { createExpertV11TestTrustRegistry, registeredExpertV11Trust, signExpertV11Issuance, verifyAndSignExpertV11Manifest,
  verifyExpertV11Issuance } from './saju-expert-v11-issuance.js';
import { ExpertV11FoundationArchive } from './saju-expert-v11-foundation-archive.js';
import { createSajuNarrativeEnvironmentKeyProviderV1, SAJU_NARRATIVE_ARTIFACT_KEY_ENV_V1 as keyEnv }
  from './saju-narrative-keyring-v1.js';
import type { PoolClient } from 'pg';
import { createExpertV11FoundationHttp } from './saju-expert-v11-foundation-http.js';

const period = { startMonth: { year: 1986, month: 2 }, monthCount: 1 };
it('enforces versioned period and pair eligibility before engine execution', () => {
  expect(() => admitExpertV11Period(EXPERT_V11_DELIVERY_VERSION, period)).not.toThrow();
  for (const monthCount of [0, 1.5, 12, 120]) {
    expect(() => admitExpertV11Period(EXPERT_V11_DELIVERY_VERSION, { ...period, monthCount })).toThrow('EXPERT_V11_PERIOD_UNSUPPORTED');
  }
  expect(() => admitExpertV11Period('production', period)).toThrow('EXPERT_V11_DELIVERY_UNSUPPORTED');
  expect(() => admitExpertV11Product({ domain: 'romance', chapterId: 'romance.reunion' as never })).toThrow();
  expect(() => admitExpertV11Product({ domain: 'romance', chapterId: 'romance.develop' }, 'colleague')).toThrow();
  expect(() => admitExpertV11Product({ domain: 'marriage', chapterId: null }, 'married_couple')).toThrow();
  expect(() => registeredExpertV11Trust('production')).toThrow('EXPERT_V11_PRODUCTION_ISSUANCE_HELD');
});

it('holds the HTTP entry point before authentication or database work in production', async () => {
  const authenticate = vi.fn();
  const handler = createExpertV11FoundationHttp({ db: undefined as never, reader: undefined as never, authenticate });
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('MYEONGHA_EXPERT_V11_DB', 'explicit-local-only');
  try {
    const result = await handler(new globalThis.Request('http://127.0.0.1/isolated/expert-v11/jobs', { method: 'POST' }));
    expect(result.status).toBe(503);
    expect((await result.json()).code).toBe('EXPERT_V11_PRODUCTION_ISSUANCE_HELD');
    expect(authenticate).not.toHaveBeenCalled();
  } finally { vi.unstubAllEnvs(); }
});

const enabled = process.env.MYEONGHA_EXPERT_V11_VALIDATION === 'explicit-local-only';
const pair = generateKeyPairSync('ed25519');
const trust = { issuer: 'saju-engine-synthetic', audience: 'myeongha-adapter-synthetic', keyId: 'synthetic-foundation',
  engineCommit: SAJU_EXPERT_V11_COMMIT, verificationKey: pair.publicKey };
const request: Request = {
  mode: 'synthetic_validation', requestId: 'synthetic-foundation', referenceDateTime: '2026-12-01T00:00:00.000Z',
  period, subject: { personRef: 'synthetic-one', birthRevisionId: 'synthetic-first-revision',
    birth: { calendarType: 'solar', date: { year: 1974, month: 2, day: 6 },
      time: { known: true, hour: 4, minute: 30 }, sexForTraditionalCalculation: 'male' } },
  chapters: SAJU_EXPERT_V11_PRODUCTS.map(x => x.id),
};
describe.skipIf(!enabled)('pinned engine V1.1 narrative foundation', () => {
  it('issues an actual pair preview with direction and exact evidence, with key rotation and signature checks', async () => {
    const engine = loadPinnedExpertV11(pinnedExpertV11Root());
    const paired: Request = { ...request, requestId: 'synthetic-foundation-pair', chapters: ['romance.develop'],
      target: { personRef: 'synthetic-other', birthRevisionId: 'synthetic-other-revision', relationshipContext: 'romantic_partner',
        birth: { calendarType: 'solar', date: { year: 1987, month: 5, day: 29 },
          time: { known: true, hour: 22, minute: 30 }, sexForTraditionalCalculation: 'female' } } };
    const product = { domain: 'romance', chapterId: 'romance.develop' } as const;
    const started = performance.now();
    const generated = engine.generateSyntheticDelivery(paired, trust, pair.privateKey);
    const generatedMs = performance.now() - started;
    const service = generateKeyPairSync('ed25519');
    const issuer = { id: 'isolated-foundation-pair', signingKey: service.privateKey, verificationKey: service.publicKey };
    const scope = { engine, trust, request: paired,
      issuer, registry: createExpertV11TestTrustRegistry({ engine: trust, issuer }),
      binding: { subjectId: 'synthetic-owner', readingId: 'synthetic-reading', grantId: 'synthetic-grant',
        attemptId: 'synthetic-attempt', specialtyId: 'romance' as const,
        target: { kind: 'chapter' as const, chapterId: 'romance.develop' }, birthRevisionId: paired.subject.birthRevisionId,
        counterpartRevisionId: paired.target!.birthRevisionId, relationshipContext: 'romantic_partner',
        referenceDateTime: paired.referenceDateTime, period: paired.period },
      purchase: { recordId: 'synthetic-record', intentId: 'synthetic-intent', receiptId: 'synthetic-payment',
        editionRef: 'synthetic-edition', userId: 'synthetic-user', counterpartConsentId: 'synthetic-consent' } };
    const manifest = verifyAndSignExpertV11Manifest({ ...scope, ...generated });
    const verifiedMs = performance.now() - started - generatedMs;
    const oldKey = randomBytes(32).toString('base64');
    const newKey = randomBytes(32).toString('base64');
    const keyring = (active: string, keys: Record<string, string>) => createSajuNarrativeEnvironmentKeyProviderV1({
      [keyEnv.activeKeyRef]: active, [keyEnv.keyringJson]: JSON.stringify(keys),
    });
    const previous = new ExpertV11FoundationArchive(keyring('synthetic-old', { 'synthetic-old': oldKey }));
    const rotated = new ExpertV11FoundationArchive(keyring('synthetic-new',
      { 'synthetic-old': oldKey, 'synthetic-new': newKey }));
    const saved = await previous.prepare(scope, manifest, generated.archive, generated.delivery);
    const rotatedWrite = await rotated.prepare(scope, manifest, generated.archive, generated.delivery);
    expect(saved.header.keyRef).toBe('synthetic-old');
    expect(rotatedWrite.header.keyRef).toBe('synthetic-new');
    expect(rotatedWrite.packets.every(packet => packet.encrypted.keyRef === 'synthetic-new')).toBe(true);
    expect(rotatedWrite.raw.every(part => part.encrypted.keyRef === 'synthetic-new')).toBe(true);
    expect(rotatedWrite.manifestHash).toBe(saved.manifestHash);
    const encryptedPackets = new Map(saved.packets.map(packet => [packet.key, packet.encrypted]));
    let selectedPackets = 0;
    let rawReads = 0;
    const client = { async query(sql: string, args: string[]) {
      if (sql.includes('.archive')) return { rows: [{ manifest_hash: saved.manifestHash, encrypted: saved.header,
        packet_count: saved.packets.length, raw_parts: saved.raw.length }] };
      if (sql.includes('.packet')) { selectedPackets++; return { rows: [{ encrypted: encryptedPackets.get(args[1]!) }] }; }
      if (sql.includes('.raw_part')) { rawReads++; return { rows: saved.raw.map((part, part_no) => ({ part_no, encrypted: part.encrypted })) }; }
      throw Error('UNEXPECTED_ARCHIVE_QUERY');
    } } as unknown as PoolClient;
    const reader = (await rotated.open(client, scope))!;
    const selectionStarted = performance.now();
    const source = await consumeExpertV11({ ...scope, ...reader, product });
    const selectedMs = performance.now() - selectionStarted;
    expect(rawReads).toBe(0);
    expect(selectedPackets).toBeLessThan(saved.packets.length);
    const [forward, reverse] = source.units.filter(unit => unit.perspective.includes('_to_'));
    expect(forward?.perspective).toBe('subject_to_target');
    expect(reverse?.perspective).toBe('target_to_subject');
    expect(source.evidence.find(row => row.id === forward?.evidenceIds[0])?.person.role).toBe('subject');
    expect(source.evidence.find(row => row.id === reverse?.evidenceIds[0])?.person.role).toBe('target');
    expect(forward?.unitRefs).not.toEqual(reverse?.unitRefs);
    const plan = planExpertV11Narrative(source);
    const body = writeExpertV11SyntheticNarrative(source, plan);
    exportExpertV11EvaluationFixture(source, body, "pair-romance.develop");
    const artifact = expertV11NarrativeBindings(source, plan, body);
    const identity = { subjectId: scope.binding.subjectId, readingId: scope.binding.readingId,
      artifactId: scope.binding.attemptId, originatingGrantId: scope.binding.grantId, target: scope.binding.target,
      sourcePayloadHash: artifact.groundingHash, editionRef: scope.purchase.editionRef };
    const keys = keyring('synthetic-new', { 'synthetic-old': oldKey, 'synthetic-new': newKey });
    const encrypted = await encryptExpertV11Narrative({ body, identity, keys });
    expect(encrypted.keyRef).toBe('synthetic-new');
    expect(await openExpertV11Narrative({ ...artifact, encrypted, identity, keys })).toEqual(body);
    const issuanceInput = { ...scope, manifest, receipt: reader.receipt, artifact };
    const issuance = signExpertV11Issuance(issuanceInput);
    expect(() => verifyExpertV11Issuance(issuanceInput, issuance)).not.toThrow();
    expect(() => verifyExpertV11Issuance(issuanceInput, { ...issuance,
      payload: { ...issuance.payload, purchase: { ...scope.purchase, userId: 'other' } },
    })).toThrow('EXPERT_V11_ISSUANCE_INVALID');
    expect(() => verifyExpertV11Issuance({ ...issuanceInput, binding: { ...scope.binding, grantId: 'other' } }, issuance))
      .toThrow('EXPERT_V11_MANIFEST_INVALID');
    const beforeReplay = performance.now();
    const restored = await reader.openRaw();
    const entry = source.evidence[0]!;
    expect(engine.resolveField(restored.raw, entry.ref, entry.archiveHash)).toBeDefined();
    const replayMs = performance.now() - beforeReplay;
    expect(rawReads).toBe(1);
    const whole = gzipSync(Buffer.concat([generated.archive.raw, Buffer.from(JSON.stringify({
      envelope: generated.archive.envelope, receipt: generated.delivery.receipt, packets: [...generated.delivery.packets],
    }))]), { level: 4 });
    const wholeStart = performance.now();
    expect(gunzipSync(whole).subarray(0, generated.archive.raw.length).equals(restored.raw)).toBe(true);
    const wholeRestoreMs = performance.now() - wholeStart;
    const missing = new ExpertV11FoundationArchive(keyring('synthetic-new', { 'synthetic-new': newKey }));
    await expect(missing.open(client, scope)).rejects.toThrow('NARRATIVE_ARTIFACT_KEY_NOT_AVAILABLE');
    const wrong = new ExpertV11FoundationArchive(keyring('synthetic-old', { 'synthetic-old': newKey }));
    await expect(wrong.open(client, scope)).rejects.toThrow();
    await expect(rotated.open(client, { ...scope, binding: { ...scope.binding, subjectId: 'other' } })).rejects.toThrow();
    const target = saved.packets[0]!;
    encryptedPackets.set(target.key, { ...target.encrypted, authTagBase64: randomBytes(16).toString('base64') });
    await expect(reader.readPacket(target.key)).rejects.toThrow();
    console.log('EXPERT_V11_FOUNDATION_PAIR', JSON.stringify({ ...saved.metrics, generatedMs, verifiedMs,
      selectedMs, selectedPackets, replayMs, wholeCompressedBytes: whole.length, wholeRestoreMs,
      peakRssKiB: process.resourceUsage().maxRSS, endToEndMs: performance.now() - started }));
  }, 180000);
  it('generates, validates, encrypts and independently reads nine base narratives and all 34 selected chapters', async () => {
    const engine = loadPinnedExpertV11(pinnedExpertV11Root());
    const delivery = verifyExpertV11DeliveryForContract(engine, request, trust, pair.privateKey);
    const key = randomBytes(32);
    const keys = { getKey: async () => ({ keyRef: 'synthetic-artifact', keyBytes: key }) };
    let sections = 0;
    const states = new Set<string>();
    const timings = [];
    const base = [...new Set(SAJU_EXPERT_V11_PRODUCTS.map(x => x.domain))].map(domain => ({ domain, chapterId: null }));
    const deep = SAJU_EXPERT_V11_PRODUCTS.map(({ domain, id }) => ({ domain, chapterId: id }));
    const perProductEngineRun = process.env.MYEONGHA_EXPERT_V11_SELECTED_MATRIX === 'explicit-local-only';
    for (const product of [...base, ...deep] satisfies ExpertV11Product[]) {
      let selectedBytes = 0;
      let selectedPackets = 0;
      const start = performance.now();
      const selectedRequest = perProductEngineRun ? {
        ...request, requestId: 'synthetic-foundation-' + (product.chapterId ?? product.domain).replace('.', '-'),
        chapters: admitExpertV11Product(product).map(row => row.id),
      } : request;
      const current = perProductEngineRun
        ? verifyExpertV11DeliveryForContract(engine, selectedRequest, trust, pair.privateKey) : delivery;
      const selectStart = performance.now();
      const source = await consumeExpertV11({ engine, request: selectedRequest, trust, receipt: current.delivery.receipt, product,
        readPacket: async hash => {
          const packet = current.delivery.packets.get(hash);
          if (packet) { selectedBytes += Buffer.byteLength(JSON.stringify(packet)); selectedPackets++; }
          return packet;
        } });
      const selectedMs = performance.now() - selectStart;
      const plan = planExpertV11Narrative(source);
      const body = writeExpertV11SyntheticNarrative(source, plan);
      exportExpertV11EvaluationFixture(source, body, product.chapterId??product.domain+"-base");
      const bindings = expertV11NarrativeBindings(source, plan, body);
      const identity = { subjectId: request.subject.personRef, readingId: request.requestId,
        artifactId: expertV11Digest(product), originatingGrantId: 'synthetic-grant',
        target: product.chapterId ? { kind: 'chapter' as const, chapterId: product.chapterId } : { kind: 'base' as const },
        sourcePayloadHash: bindings.groundingHash, editionRef: 'synthetic-v11-test' };
      const encrypted = await encryptExpertV11Narrative({ body, identity, keys });
      expect(await openExpertV11Narrative({ ...bindings, encrypted, identity, keys })).toEqual(body);
      const first = body.sections[0]!;
      expect(() => validateExpertV11Narrative(source, plan, { ...body, sections: [
        { ...first, paragraphs: ['상대방은 반드시 연락할 것입니다.'] }, ...body.sections.slice(1),
      ] })).toThrow('EXPERT_V11_RENDER_INVALID');
      expect(selectedPackets).toBeLessThanOrEqual(current.delivery.packets.size);
      if (product.chapterId === null) { expect(body.sections).toHaveLength(7); sections += body.sections.length; }
      else {
        const row = SAJU_EXPERT_V11_PRODUCTS.find(x => x.id === product.chapterId)!;
        expect(first.paragraphs).toContain(row.limit);
        states.add(first.state);
        const field = source.evidence[0];
        if (field) expect(current.reader.resolve(field.ref).metadata.claimId).toBe(field.ref.claimId);
      }
      timings.push({ product, selectedBytes, selectedPackets, selectedMs, generatedMs: current.generatedMs,
        verifiedMs: current.verifiedMs, packetCount: current.delivery.packets.size, rawBytes: current.archive.raw.length,
        artifactEncryptedBytes: Buffer.byteLength(JSON.stringify(encrypted)), endToEndMs: performance.now() - start });
      if (perProductEngineRun) {
        console.log('EXPERT_V11_FOUNDATION_SELECTION', JSON.stringify(timings.at(-1)));
        globalThis.gc?.();
      }
    }
    expect(sections).toBe(63);
    expect(states.has('not_established')).toBe(true);
    expect(states.has('withheld')).toBe(true);
    await expect(consumeExpertV11({ engine, request, trust, receipt: delivery.delivery.receipt, product: deep[0]!,
      readPacket: async () => undefined })).rejects.toThrow('EXPERT_V11_PACKET_MISSING');
    await expect(consumeExpertV11({ engine, request, trust, receipt: delivery.delivery.receipt, product: deep[0]!,
      readPacket: async hash => ({ ...delivery.delivery.packets.get(hash), tampered: true }) })).rejects.toThrow('Invalid content packet');
    console.log('EXPERT_V11_FOUNDATION_MATRIX', JSON.stringify({ base: 9, sections, chapters: 34, states: [...states],
      generatedMs: delivery.generatedMs, verifiedMs: delivery.verifiedMs, archiveBytes: delivery.archive.raw.length,
      packets: delivery.delivery.packets.size, maxPacketBytes: Math.max(...Array.from(delivery.delivery.packets.values(),
        packet => Buffer.byteLength(JSON.stringify(packet)))), peakRssKiB: process.resourceUsage().maxRSS, timings }));
  }, 900000);
});

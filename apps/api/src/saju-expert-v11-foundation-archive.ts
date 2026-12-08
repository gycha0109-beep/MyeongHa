import { gzip, gunzip } from 'node:zlib';
import { promisify } from 'node:util';
import type { PoolClient } from 'pg';
import { expertV11Digest, type Archive, type Delivery, type Json, type Receipt } from './saju-expert-v11-service-adapter.js';
import { requireExpertV11 } from './saju-expert-v11-consumption.js';
import { expertV11RawHash, verifyExpertV11Manifest, type ExpertV11Manifest } from './saju-expert-v11-issuance.js';
import {
  decryptSajuNarrativeArtifactBodyV1, encryptSajuNarrativeArtifactBodyV1,
  type EncryptedSajuNarrativeArtifactBodyV1, type SajuNarrativeArtifactKeyProviderV1,
} from './saju-narrative-artifact-crypto-v1.js';
import { expertV11FoundationSchema as schema } from './saju-expert-v11-foundation-postgres.js';

const chunk = 512 * 1024;
const rawCap = 256 * 1024 * 1024;
const packetCap = 128 * 1024;
const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);
type Open = Omit<Parameters<typeof verifyExpertV11Manifest>[0], 'manifest' | 'receipt'>;
type Header = { manifest: ExpertV11Manifest; receipt: Receipt };
type Content = { key: string; encrypted: EncryptedSajuNarrativeArtifactBodyV1 };
type Prepared = {
  manifestHash: string; header: EncryptedSajuNarrativeArtifactBodyV1;
  packets: Content[]; raw: Content[]; metrics: {
    packets: number; maxPacketBytes: number; encryptedPacketBytes: number;
    rawBytes: number; compressedRawBytes: number; encryptedRawBytes: number;
  };
};

function identity(scope: Open, source: string, part: string) {
  return { subjectId: scope.binding.subjectId, readingId: scope.binding.readingId,
    artifactId: scope.binding.attemptId + ':' + part, originatingGrantId: scope.binding.grantId,
    target: scope.binding.target, sourcePayloadHash: source, editionRef: scope.purchase.editionRef };
}

export class ExpertV11FoundationArchive {
  constructor(private readonly keys: SajuNarrativeArtifactKeyProviderV1) {}

  async prepare(scope: Open, manifest: ExpertV11Manifest, archive: Archive, delivery: Delivery): Promise<Prepared> {
    const { receipt, packets } = delivery;
    verifyExpertV11Manifest({ ...scope, manifest, receipt });
    const manifestHash = expertV11Digest(manifest);
    const source = manifest.payload;
    requireExpertV11(source.archiveHash === expertV11RawHash(archive.raw)
      && source.rawBytes === archive.raw.length && source.sourceEnvelopeHash === expertV11Digest(archive.envelope)
      && source.packetCount === packets.size && source.packetSetHash === expertV11Digest([...packets.keys()].sort())
      && packets.size <= 8192, 'EXPERT_V11_ARCHIVE_BINDING');
    const encrypt = (part: string, plaintext: string) => encryptSajuNarrativeArtifactBodyV1({
      identity: identity(scope, manifestHash, part), plaintext, keyProvider: this.keys,
    });
    const header = await encrypt('manifest', JSON.stringify({ manifest, receipt }));
    const encryptedPackets: Content[] = [];
    let maxPacketBytes = 0;
    for (const [hash, packet] of packets) {
      const text = JSON.stringify(packet);
      const size = Buffer.byteLength(text);
      requireExpertV11(hash === expertV11Digest(packet) && size <= packetCap, 'EXPERT_V11_PACKET_INVALID');
      maxPacketBytes = Math.max(maxPacketBytes, size);
      encryptedPackets.push({ key: hash, encrypted: await encrypt('packet:' + hash, text) });
    }
    const envelope = Buffer.from(JSON.stringify(archive.envelope));
    const envelopeLength = Buffer.alloc(4);
    envelopeLength.writeUInt32BE(envelope.length);
    requireExpertV11(envelope.length + archive.raw.length + 4 <= rawCap, 'EXPERT_V11_RAW_ARCHIVE_LIMIT');
    const compressed = await gzipAsync(Buffer.concat([envelopeLength, envelope, archive.raw]), { level: 4 });
    const raw: Content[] = [];
    for (let offset = 0; offset < compressed.length; offset += chunk) {
      const key = String(raw.length);
      raw.push({ key, encrypted: await encrypt('raw:' + key, compressed.subarray(offset, offset + chunk).toString('base64')) });
    }
    const bytes = (items: Content[]) => items.reduce((n, item) => n + Buffer.byteLength(JSON.stringify(item.encrypted)), 0);
    return { manifestHash, header, packets: encryptedPackets, raw,
      metrics: { packets: packets.size, maxPacketBytes, encryptedPacketBytes: bytes(encryptedPackets),
        rawBytes: archive.raw.length, compressedRawBytes: compressed.length, encryptedRawBytes: bytes(raw) } };
  }

  /** One transaction publishes the manifest, all packets, and the raw archive. */
  async insert(c: PoolClient, scope: Open, data: Prepared, partial?: () => Promise<void>) {
    const id = scope.binding.attemptId;
    await c.query(`insert into ${schema}.archive(job_id,manifest_hash,encrypted,packet_count,raw_parts)
      values($1,$2,$3,$4,$5)`, [id, data.manifestHash, JSON.stringify(data.header), data.packets.length, data.raw.length]);
    for (const [offset, item] of data.raw.entries()) {
      await c.query(`insert into ${schema}.raw_part(job_id,part_no,encrypted) values($1,$2,$3)`,
        [id, item.key, JSON.stringify(item.encrypted)]);
      if (offset === 0) await partial?.();
    }
    for (let offset = 0; offset < data.packets.length; offset += 64) {
      const batch = data.packets.slice(offset, offset + 64);
      await c.query(`insert into ${schema}.packet(job_id,hash,encrypted)
        select $1, item.hash,item.encrypted from jsonb_to_recordset($2::jsonb) item(hash text,encrypted jsonb)`,
      [id, JSON.stringify(batch.map(({ key, encrypted }) => ({ hash: key, encrypted })))]);
    }
  }

  async open(c: PoolClient, scope: Open) {
    const id = scope.binding.attemptId;
    const { rows: [row] } = await c.query(`select manifest_hash,encrypted,packet_count,raw_parts
      from ${schema}.archive where job_id=$1`, [id]);
    if (!row) return undefined;
    const decrypt = (part: string, encrypted: EncryptedSajuNarrativeArtifactBodyV1) => decryptSajuNarrativeArtifactBodyV1({
      identity: identity(scope, row.manifest_hash, part), encrypted, keyProvider: this.keys,
    });
    const { manifest, receipt } = JSON.parse(await decrypt('manifest', row.encrypted)) as Header;
    requireExpertV11(expertV11Digest(manifest) === row.manifest_hash
      && manifest.payload.packetCount === row.packet_count, 'EXPERT_V11_ARCHIVE_MANIFEST_MISMATCH');
    verifyExpertV11Manifest({ ...scope, manifest, receipt });
    const readPacket = async (hash: string) => {
      requireExpertV11(/^[a-f0-9]{64}$/u.test(hash), 'EXPERT_V11_PACKET_INVALID');
      const { rows: [packet] } = await c.query(`select encrypted from ${schema}.packet where job_id=$1 and hash=$2`, [id, hash]);
      if (!packet) return undefined;
      const decoded = await decrypt('packet:' + hash, packet.encrypted);
      requireExpertV11(Buffer.byteLength(decoded) <= packetCap, 'EXPERT_V11_PACKET_INVALID');
      const result = JSON.parse(decoded) as Json;
      requireExpertV11(expertV11Digest(result) === hash, 'EXPERT_V11_PACKET_INVALID');
      return result;
    };
    const openRaw = async () => {
      requireExpertV11(Number.isSafeInteger(row.raw_parts) && row.raw_parts >= 1 && row.raw_parts <= 1024,
        'EXPERT_V11_RAW_COUNT_INVALID');
      const { rows } = await c.query(`select part_no,encrypted from ${schema}.raw_part where job_id=$1 order by part_no`, [id]);
      requireExpertV11(rows.length === row.raw_parts && rows.every((part, n) => part.part_no === n), 'EXPERT_V11_RAW_INCOMPLETE');
      const parts: Buffer[] = [];
      for (const part of rows) parts.push(Buffer.from(await decrypt('raw:' + part.part_no, part.encrypted), 'base64'));
      const restored = await gunzipAsync(Buffer.concat(parts), { maxOutputLength: rawCap });
      const length = restored.readUInt32BE();
      requireExpertV11(length > 0 && length + 4 < restored.length, 'EXPERT_V11_RAW_FRAME_INVALID');
      const envelope = JSON.parse(restored.subarray(4, 4 + length).toString('utf8')) as Archive['envelope'];
      const raw = restored.subarray(4 + length);
      requireExpertV11(expertV11RawHash(raw) === manifest.payload.archiveHash && raw.length === manifest.payload.rawBytes
        && expertV11Digest(envelope) === manifest.payload.sourceEnvelopeHash, 'EXPERT_V11_RAW_INTEGRITY');
      return { raw, envelope };
    };
    const replay = async () => {
      const { rows } = await c.query<{ hash: string }>(`select hash
        from ${schema}.packet where job_id=$1 order by hash`, [id]);
      const hashes = rows.map(packet => packet.hash);
      requireExpertV11(hashes.length === manifest.payload.packetCount
        && expertV11Digest(hashes.sort()) === manifest.payload.packetSetHash, 'EXPERT_V11_PACKET_SET_INCOMPLETE');
      const restored = new Map<string, Json>();
      for (const hash of hashes) {
        const packet = await readPacket(hash);
        requireExpertV11(packet, 'EXPERT_V11_PACKET_MISSING');
        restored.set(hash, packet);
      }
      const archive = await openRaw();
      scope.engine.openVerifiedDelivery(receipt, restored, archive, scope.request, scope.trust);
      return { archiveHash: manifest.payload.archiveHash, packetCount: hashes.length };
    };
    return { manifest, receipt, readPacket, openRaw, replay };
  }
}

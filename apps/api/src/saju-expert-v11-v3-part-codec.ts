import { gzip, gzipSync, gunzipSync } from 'node:zlib';
import { promisify } from 'node:util';
const gzipAsync=promisify(gzip);
import { requireExpertV11 } from './saju-expert-v11-consumption.js';
export const V3_ARCHIVE_PART_BYTES = 512 * 1024;
const prefix = 'gzip-v1:';
export function encodeV3ArchivePart(bytes: Buffer): string {
  requireExpertV11(bytes.length > 0 && bytes.length <= V3_ARCHIVE_PART_BYTES, 'EXPERT_V11_V3_PART_INVALID');
  const raw = bytes.toString('base64');
  const compressed = prefix + gzipSync(bytes, { level: 6 }).toString('base64');
  return compressed.length < raw.length ? compressed : raw;
}
/** Same byte representation and compression decision as the synchronous codec,
 * with compression off the request-management event loop. */
export async function encodeV3ArchivePartAsync(bytes: Buffer): Promise<string> {
  requireExpertV11(bytes.length > 0 && bytes.length <= V3_ARCHIVE_PART_BYTES, 'EXPERT_V11_V3_PART_INVALID');
  const raw=bytes.toString('base64');
  const compressed=prefix+(await gzipAsync(bytes,{level:6})).toString('base64');
  return compressed.length<raw.length?compressed:raw;
}
export function decodeV3ArchivePart(text: string, expectedBytes: number): Buffer {
  requireExpertV11(Number.isSafeInteger(expectedBytes) && expectedBytes > 0 && expectedBytes <= V3_ARCHIVE_PART_BYTES
    && typeof text === 'string' && text.length <= Math.ceil(V3_ARCHIVE_PART_BYTES / 3) * 4 + prefix.length,
    'EXPERT_V11_V3_PART_INVALID');
  const compressed = text.startsWith(prefix);
  const encoded = compressed ? text.slice(prefix.length) : text;
  const packed = Buffer.from(encoded, 'base64');
  requireExpertV11(packed.toString('base64') === encoded && packed.length > 0, 'EXPERT_V11_V3_PART_INVALID');
  let result: Buffer;
  const options = { maxOutputLength: expectedBytes, rejectGarbageAfterEnd: true };
  try { result = compressed ? gunzipSync(packed, options) : packed; }
  catch { throw Error('EXPERT_V11_V3_PART_INVALID'); }
  requireExpertV11(result.length === expectedBytes, 'EXPERT_V11_V3_PART_INVALID');
  return result;
}

import { describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { encodeV3ArchivePart, encodeV3ArchivePartAsync, decodeV3ArchivePart, V3_ARCHIVE_PART_BYTES } from './saju-expert-v11-v3-part-codec.js';
describe('lossless encrypted archive parts', () => {
  it('compresses repetitive UTF-8 and preserves exact bytes', () => {
    const bytes = Buffer.from(JSON.stringify(Array.from({length: 2000}, () => ({claim:'전통 명리 판정',state:'established'}))));
    const encoded = encodeV3ArchivePart(bytes);
    expect(encoded.startsWith('gzip-v1:')).toBe(true);
    expect(encoded.length).toBeLessThan(bytes.toString('base64').length);
    expect(decodeV3ArchivePart(encoded, bytes.length)).toEqual(bytes);
    console.log('SYNTHETIC_CODEC_BYTES', bytes.length, bytes.toString('base64').length, encoded.length);
  });
  it('reads existing parts and does not expand incompressible data', () => {
    const bytes = randomBytes(V3_ARCHIVE_PART_BYTES);
    expect(decodeV3ArchivePart(bytes.toString('base64'), bytes.length)).toEqual(bytes);
    expect(encodeV3ArchivePart(bytes)).toBe(bytes.toString('base64'));
    expect(decodeV3ArchivePart(encodeV3ArchivePart(bytes), bytes.length)).toEqual(bytes);
  });
  it('keeps the identical stored representation when compression is asynchronous', async () => {
    for(const bytes of [Buffer.from('전통 명리 판정'.repeat(2000)),randomBytes(V3_ARCHIVE_PART_BYTES),Buffer.alloc(V3_ARCHIVE_PART_BYTES,65)]){
      const encoded=await encodeV3ArchivePartAsync(bytes);
      expect(encoded).toBe(encodeV3ArchivePart(bytes));
      expect(decodeV3ArchivePart(encoded,bytes.length)).toEqual(bytes);
    }
    await expect(encodeV3ArchivePartAsync(Buffer.alloc(0))).rejects.toThrow('EXPERT_V11_V3_PART_INVALID');
    await expect(encodeV3ArchivePartAsync(Buffer.alloc(V3_ARCHIVE_PART_BYTES+1))).rejects.toThrow('EXPERT_V11_V3_PART_INVALID');
  });
  it('rejects corrupt, trailing, oversized and noncanonical parts', () => {
    const gzip = gzipSync(Buffer.alloc(4096, 65));
    for (const encoded of ['!', 'QQ', 'gzip-v1:'+gzip.subarray(0, 8).toString('base64'),
      'gzip-v1:'+Buffer.concat([gzip, Buffer.from('junk')]).toString('base64'),
      'gzip-v1:'+Buffer.concat([gzip, gzip]).toString('base64')]) {
      expect(() => decodeV3ArchivePart(encoded, 4096)).toThrow('EXPERT_V11_V3_PART_INVALID');
    }
    expect(() => decodeV3ArchivePart('gzip-v1:'+gzip.toString('base64'), 1)).toThrow('EXPERT_V11_V3_PART_INVALID');
    expect(() => encodeV3ArchivePart(Buffer.alloc(V3_ARCHIVE_PART_BYTES+1))).toThrow();
    expect(() => decodeV3ArchivePart('QQ==', V3_ARCHIVE_PART_BYTES+1)).toThrow();
  });
});

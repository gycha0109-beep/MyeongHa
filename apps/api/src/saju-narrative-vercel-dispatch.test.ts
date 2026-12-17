import { describe, expect, it } from 'vitest';
import {
  resolveMeDispatchTargetForTestV1,
  toCanonicalMeRequestForTestV1,
} from '../../../api/me.js';

const jobId = '11111111-1111-4111-8111-111111111111';

describe('specialist narrative /api/me dispatch', () => {
  it('maps the catalog and independent Reader to fixed internal routes', async () => {
    const catalog = new Request(
      'https://myeongha.example/api/me?__myeongha_narrative_route=catalog',
    );
    const catalogTarget = resolveMeDispatchTargetForTestV1(catalog);
    expect(catalogTarget).toEqual({ kind: 'narrative', route: '/api/saju/narrative/catalog' });
    expect(new URL((await toCanonicalMeRequestForTestV1(catalog, catalogTarget ?? undefined)).url).pathname)
      .toBe('/api/saju/narrative/catalog');

    const reader = new Request(
      `https://myeongha.example/api/me?__myeongha_narrative_route=reader&readingId=${jobId}&specialtyId=career&target=chapter&chapterId=career.promotion`,
    );
    const readerTarget = resolveMeDispatchTargetForTestV1(reader);
    expect(readerTarget).toEqual({ kind: 'narrative', route: '/api/records/narrative' });
    const canonicalReader = await toCanonicalMeRequestForTestV1(reader, readerTarget ?? undefined);
    expect(new URL(canonicalReader.url).pathname).toBe('/api/records/narrative');
    expect(new URL(canonicalReader.url).searchParams.get('readingId')).toBe(jobId);
    expect(new URL(canonicalReader.url).searchParams.get('specialtyId')).toBe('career');
    expect(new URL(canonicalReader.url).searchParams.get('target')).toBe('chapter');
    expect(new URL(canonicalReader.url).searchParams.get('chapterId')).toBe('career.promotion');
  });

  it('preserves the generation body and requires POST', async () => {
    const source = new Request(
      'https://myeongha.example/api/me?__myeongha_narrative_route=generate',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ readingId: jobId, specialtyId: 'career', target: { kind: 'base' } }),
      },
    );
    const target = resolveMeDispatchTargetForTestV1(source);
    expect(target).toEqual({ kind: 'narrative', route: '/api/saju/narrative/generate' });
    const canonical = await toCanonicalMeRequestForTestV1(source, target ?? undefined);
    expect(new URL(canonical.url).pathname).toBe('/api/saju/narrative/generate');
    expect(await canonical.json()).toEqual({
      readingId: jobId,
      specialtyId: 'career',
      target: { kind: 'base' },
    });
    expect(resolveMeDispatchTargetForTestV1(new Request(
      'https://myeongha.example/api/me?__myeongha_narrative_route=generate',
    ))).toBeNull();
  });

  it('maps owner-scoped job status and rejects mixed or malformed markers', async () => {
    const request = new Request(
      `https://myeongha.example/api/me?__myeongha_narrative_route=job&__myeongha_narrative_job_id=${jobId}`,
    );
    const target = resolveMeDispatchTargetForTestV1(request);
    expect(target).toEqual({
      kind: 'narrative',
      route: `/api/saju/narrative/jobs/${jobId}`,
    });
    expect(resolveMeDispatchTargetForTestV1(new Request(
      `https://myeongha.example/api/me?__myeongha_narrative_route=job&__myeongha_narrative_job_id=${jobId}&unexpected=1`,
    ))).toBeNull();
    expect(resolveMeDispatchTargetForTestV1(new Request(
      'https://myeongha.example/api/me?__myeongha_narrative_route=job&__myeongha_narrative_job_id=bad',
    ))).toBeNull();
  });
});

it('routes the customer checkout POST and preserves the exact product selection',async()=>{
 const req=new Request('https://myeongha.example/api/me?__myeongha_narrative_route=checkout',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({productId:'wealth.base'})});
 const target=resolveMeDispatchTargetForTestV1(req);
 expect(target).toEqual({kind:'narrative',route:'/api/saju/narrative/checkout'});
 expect(await (await toCanonicalMeRequestForTestV1(req,target??undefined)).json()).toEqual({productId:'wealth.base'});
 expect(resolveMeDispatchTargetForTestV1(new Request(req.url))).toBeNull();
});

import { generateKeyPairSync, randomUUID, randomBytes, sign } from 'node:crypto';
import { Pool } from 'pg';
import { withTemporalBrowserV1 } from '../../../scripts/local/verify-temporal-reading-browser.js';
import {handleOfficialReadingRecordRequestV1} from './official-reading-record-http.js';
import {handleReadingHistoryRequestV1} from './reading-history-http.js';
import { readApprovedSajuIssueScopeV1 } from './postgres-approved-saju-issue-scope-v1.js';
import { executePostgresApprovedSajuIssuerTransactionV1 } from './postgres-subject-execution.js';
import type { SajuProductionReadingRequestV1 } from './saju-production-reading-http-adapter.js';
import { TEMPORAL_RETENTION_PATH_V1 } from './saju-temporal-reading-pdf-http-v1.js';
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { prepareTemporalReadingPdfV1 } from './saju-temporal-reading-pdf-v1.js';
import { createIsolatedTemporalReadingPdfHttpV1, TEMPORAL_READING_PDF_PATH_V1 } from './saju-temporal-reading-pdf-http-v1.js';
import type { PostgresSubjectPoolV1 } from './postgres-subject-execution.js';
import type { OfficialReadingRecordAuthorityRowV1 } from './official-reading-record-read.js';
import { SAJU_GROUNDING_AXIS_REGISTRY_VERSION_V1 } from '../../../packages/domain/src/index.js';
import { projectSajuCanonicalReaderGroundingV1 } from './saju-canonical-reader-source-v1.js';
import { hashSajuHeldSourceProofRequestV1 as hash } from './saju-held-source-proof-verifier-v1.js';
import {
  createSajuProductionReadingIssueSourceV1,
  verifyArchivedSajuProductionIssueProofV1,
} from './saju-production-reading-issue-source-v1.js';

function fixture(component: 'month' | 'year' = 'month', pdf=false, db?:{request:SajuProductionReadingRequestV1;releaseRef:string;sourceBirthRevisionId:string;sourceBirthInputHash:string;readingId:string;executionAttemptId:string}) {
  const isYear = component === 'year';
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const readingId = db?.readingId??randomUUID();
  const nativeReadingId = 'isolated-temporal-reading';
  const executionAttemptId = db?.executionAttemptId??randomUUID();
  const sourceBirthRevisionId = db?.sourceBirthRevisionId??randomUUID();
  const sourceBirthInputHash = db?.sourceBirthInputHash??('sha256:v1:' + 'b'.repeat(64));
  const externalRequestRef = 'saju_source_' + randomUUID();
  const referenceDateTime = db?.request.reading.periodReferenceDateTime??'2026-11-07T09:52:00.000Z';
  const local=new Date(Date.parse(referenceDateTime)+9*3600000),year=local.getUTCFullYear(),month=local.getUTCMonth()+1;
  const civil=(y:number,m:number)=>new Date(Date.UTC(y,m-1,1)-9*3600000).toISOString();
  const releaseRef = db?.releaseRef??('isolated-' + component + '-v1');
  const boundaryAt = isYear ? year+'-02-04T02:00:00.000Z' : db?new Date(Date.UTC(year,month-1,7,9,52)).toISOString():referenceDateTime;
  const engineVersion = 'isolated-engine';
  const snapshotId = 'isolated-calculation';
  const request:SajuProductionReadingRequestV1 = db?.request??{
    birth: { calendarType: 'solar', date: '1992-07-14', time: '15:20', sex: 'female' },
    reading: { text: isYear ? '올해' : '이번 달', periodReferenceDateTime: referenceDateTime },
  } as const;
  const stableReading = { readingId: nativeReadingId, ...(pdf?{sections:[{sectionType:'timing',state:'complete',title:'기간별 해설',blocks:[{type:'paragraph',text:'저장된 해설 원문입니다.'},{type:'key_points',items:['두 번째 문장입니다.']}]}],disclosures:[{type:'scope_limitation',text:'기존 안내문'}]}:{}) };
  const stable = {
    responseVersion: 'myeonghwa-product-reading-response-v2', state: 'delivered',
    messageCode: 'READING_DELIVERED', requiredAction: 'none', reading: stableReading,
  };
  const response = { ...stable, responseId: pdf?'reading_response_aaaaaaaaaaaaaaaaaaaaaaaa':'isolated-response', reading: { ...stableReading, generatedAt: referenceDateTime } };
  const storedResponse = { ...response, reading: { ...response.reading, readingId } };
  const storedResponseHash = 'sha256:v1:' + hash(storedResponse);
  const units = ['a', 'b'].map((key, index) => ({
    unitId: 'grounding_unit_v2_' + key.repeat(24),
    domain: 'general', axis: 'timing', narrativeRole: 'primary',
    semanticKey: 'general:temporal:fixture-' + index, canonicalMeaning: '격리 검증 판정 ' + index,
    sourceCanonicalUnitRefs: ['canonical_reading_unit_' + key.repeat(24)],
    qualifiers: [], prohibitedExtensions: [], requiredCompanionUnitRefs: [],
    requiredDisclosureRefs: [], realizationPolicyRef: 'bounded_semantic_paraphrase_v1',
  }));
  const semanticHash = 'c'.repeat(64);
  const readerSource = {
    grounding: {
      schemaVersion: 'myeonghwa-character-grounding-v2',
      projectionVersion: 'myeonghwa-character-grounding-projection-v3',
      axisRegistryVersion: SAJU_GROUNDING_AXIS_REGISTRY_VERSION_V1,
      readingRef: nativeReadingId, productResponseVersion: stable.responseVersion, engineVersion,
      readingDomain: 'general', sourceResponseHash: hash(stable), sourceSemanticHash: semanticHash,
      groundingHash: 'd'.repeat(64), units, disclosures: [], ambiguities: [],
    },
    semanticSource: {
      version: 'myeongha-official-reading-semantic-source-handoff-v1',
      semanticHash, snapshotId, officialReportHash: 'e'.repeat(64),
      units: units.map((unit, index) => ({
        unitId: unit.sourceCanonicalUnitRefs[0], sourceRefs: [],
        factRefs: [isYear
          ? index === 0 ? 'temporal.segmentsById.before_ipchun.annualStemTenGod' : 'temporal.annualStemTenGod'
          : `temporal.segmentsById.${index === 0 ? 'before_jeol' : 'after_jeol'}.monthlyStemTenGod`],
      })),
    },
    temporal: {
      calendar: {
        version: 'myeonghwa-temporal-reader-evidence-v1', scope: isYear ? 'annual' : 'monthly',
        intervalConvention: 'half_open_start_inclusive_end_exclusive',
        referenceDateTime, timeZone: 'Asia/Seoul', targetYear: year,
        ...(isYear ? {} : { targetMonth: month }), snapshotId,
        responseBodyHash: hash(response), calculationHash: 'f'.repeat(64),
        boundary: { at: boundaryAt },
        referenceSegmentId: isYear ? (referenceDateTime<boundaryAt?'before_ipchun':'after_ipchun') : (referenceDateTime<boundaryAt?'before_jeol':'after_jeol'),
        segments: isYear ? [
          { id: 'before_ipchun', startsAt: civil(year,1), endsAt: boundaryAt,
            pillar: { stem: '을', branch: '사' }, stemTenGod: '정인', natalBranchRelations: {} },
          { id: 'after_ipchun', startsAt: boundaryAt, endsAt: civil(year+1,1),
            pillar: { stem: '병', branch: '오' }, stemTenGod: '편인', natalBranchRelations: {} },
        ] : [
          { id: 'before_jeol', startsAt: civil(year,month), endsAt: boundaryAt,
            pillar: { stem: '무', branch: '술' }, stemTenGod: '정인', natalBranchRelations: {} },
          { id: 'after_jeol', startsAt: boundaryAt, endsAt: civil(year,month+1),
            pillar: { stem: '기', branch: '해' }, stemTenGod: '편인', natalBranchRelations: {} },
        ],
        dayunOverlap: { status: 'unavailable' } as
          { status: 'unavailable'; reasonCode?: string } |
          { status: 'resolved'; contextId: string; segments: Array<{
            index: number; startsAt: string; endsAt: string; pillar: { stem: string; branch: string };
          }> },
      },
      unitWindows: units.map((unit, index) => ({
        unitId: unit.unitId, segmentIds: [isYear
          ? index === 0 ? 'before_ipchun' : 'after_ipchun'
          : index === 0 ? 'before_jeol' : 'after_jeol'],
      })),
    },
  };
  const trust = {
    authorityHash: '1'.repeat(64), issuer: 'isolated-saju', audience: 'isolated-myeongha',
    keyId: db?'isolated-key-'+readingId:'isolated-key', verificationKey: publicKey,
  };
  function signProofWithoutReaderSource() {
    const payload = {
      version: 'myeonghwa-production-reading-issue-proof-v1',
      authorityHash: trust.authorityHash, issuer: trust.issuer, audience: trust.audience, keyId: trust.keyId,
      executionAttemptId, externalRequestRef, releaseRef,
      requestBodyHash: hash(request), responseBodyHash: hash(response),
      nativeReadingId, engineVersion, issuedAtMs: Date.now(),
    };
    const signature = sign(null, Buffer.from('myeongha/saju/production-reading-issue/v1\0' + hash(payload)),
      privateKey).toString('base64url');
    return { payload, signature };
  }
  async function exchange(source: unknown = readerSource, requireCanonicalReaderSource = true) {
    const payload = {
      version: 'myeonghwa-production-reading-issue-proof-v1',
      authorityHash: trust.authorityHash, issuer: trust.issuer, audience: trust.audience, keyId: trust.keyId,
      executionAttemptId, externalRequestRef, releaseRef,
      requestBodyHash: hash(request), responseBodyHash: hash(response),
      ...(source === null ? {} : { readerSourceHash: hash(source) }),
      nativeReadingId, engineVersion, issuedAtMs: Date.now(),
    };
    const signature = sign(null, Buffer.from('myeongha/saju/production-reading-issue/v1\0' + hash(payload)),
      privateKey).toString('base64url');
    const { adapter, sourceVerifier } = createSajuProductionReadingIssueSourceV1({
      ...trust, baseUrl: 'https://isolated.example.test', bearerToken: 'isolated-synthetic-bearer',
      requireCanonicalReaderSource,
      async fetchImpl(_url, init) {
        expect(init.headers['x-myeongha-reader-source']).toBe(
          requireCanonicalReaderSource ? 'canonical-v1' : undefined);
        return Response.json(source === null ? response : { ...response, readerSource: source }, { headers: {
          'x-myeonghwa-product-reading-response-admitted': stable.responseVersion,
          'x-myeongha-saju-external-request-ref': externalRequestRef,
          'x-myeonghwa-production-issue-proof': Buffer.from(JSON.stringify({ payload, signature })).toString('base64url'),
        } });
      },
    });
    const attested = await adapter.requestPreparedReading!(request, {
      executionAttemptId, sourceBirthRevisionId, sourceBirthInputHash, releaseRef,
    });
    expect(attested.response).not.toHaveProperty('readerSource');
    return sourceVerifier.verifyProductionIssue({
      sourceResponse: attested.response, executedRequest: request, subjectId: randomUUID(),
      dbReadingId: readingId, readingSessionId: randomUUID(), sourceBirthRevisionId, executionAttemptId,
    });
  }
  return { referenceDateTime, readerSource, exchange, signProofWithoutReaderSource, archive: {
    trusts: [trust], readingId, storedResponse, storedResponseHash,
  }, receipt: {
    acceptedAt: new Date().toISOString(), component, periodReferenceDateTime: referenceDateTime,
    nativeReadingId, executionAttemptId, sourceRequestHash: hash(request), releaseRef,
    externalRequestRef, engineVersion, storedResponseHash,
  } };
}

describe('signed canonical temporal issue', () => {
  it('preserves the exact purchase period through the archived Reader disclosure', async () => {
    const input = fixture();
    const issued = await input.exchange();
    expect(issued?.issueProof?.readerSource).toEqual(input.readerSource);
    const receipt = { ...input.receipt, proof: issued!.issueProof };
    const result = verifyArchivedSajuProductionIssueProofV1({ ...input.archive, receipt });
    const grounding = projectSajuCanonicalReaderGroundingV1(result!.readerSource!, {
      readingId: input.archive.readingId, storedResponseHash: input.archive.storedResponseHash, sajuDomain: 'general',
    });
    expect(grounding.disclosures).toHaveLength(2);
    expect(grounding.disclosures[1]?.text).toContain('18:52:00');
    expect(grounding.disclosures[1]?.text).toContain('기해');
    expect(grounding.units[1]?.requiredDisclosureRefs).toEqual([grounding.disclosures[1]?.disclosureRef]);
    expect(verifyArchivedSajuProductionIssueProofV1({
      ...input.archive, receipt: { ...receipt, periodReferenceDateTime: '2026-12-01T00:00:00.000Z' },
    })).toBeNull();
  });

  it('preserves a signed full-year Reading across both Ipchun windows and Reader reopening', async () => {
    const input = fixture('year');
    const issued = await input.exchange();
    expect(issued?.issueProof?.readerSource).toEqual(input.readerSource);
    const reopened = verifyArchivedSajuProductionIssueProofV1({
      ...input.archive, receipt: { ...input.receipt, proof: issued!.issueProof },
    });
    expect(reopened?.readerSource?.temporal?.calendar.scope).toBe('annual');
    const grounded = projectSajuCanonicalReaderGroundingV1(reopened!.readerSource!, {
      readingId: input.archive.readingId,
      storedResponseHash: input.archive.storedResponseHash,
      sajuDomain: 'general',
    });
    expect(grounded.disclosures).toHaveLength(2);
    expect(grounded.disclosures[0]?.text).toContain('을사');
    expect(grounded.disclosures[1]?.text).toContain('병오');
    expect(grounded.units[0]?.requiredDisclosureRefs).toEqual([
      grounded.disclosures[0]?.disclosureRef,
    ]);
    expect(grounded.units[1]?.requiredDisclosureRefs).toEqual([
      grounded.disclosures[1]?.disclosureRef,
    ]);
  });

  it('rejects a valid source-less signed monthly proof at both issue and archived reread', async () => {
    const input = fixture();
    // Even an accidentally disabled global flag must not bypass the period gate.
    expect(await input.exchange(null, false)).toBeNull();
    const signedWithoutSource = input.signProofWithoutReaderSource();
    const stored = verifyArchivedSajuProductionIssueProofV1({
      ...input.archive,
      receipt: { ...input.receipt, proof: signedWithoutSource },
    });
    expect(stored).toBeNull();
  });

  it('rejects a correctly signed monthly source when the archived purchase claims an annual scope', async () => {
    const input = fixture();
    const issued = await input.exchange();
    expect(issued).not.toBeNull();
    expect(verifyArchivedSajuProductionIssueProofV1({
      ...input.archive,
      receipt: {
        ...input.receipt, component: 'year', proof: issued!.issueProof,
      },
    })).toBeNull();
  });

  it('holds signed material with an uncovered or shifted segment', async () => {
    const input = fixture();
    const missing = structuredClone(input.readerSource);
    missing.temporal.unitWindows.pop();
    expect(await input.exchange(missing)).toBeNull();
    const shifted = structuredClone(input.readerSource);
    shifted.temporal.calendar.segments[1]!.startsAt = '2026-11-07T10:00:00.000Z';
    expect(await input.exchange(shifted)).toBeNull();
    const swapped = structuredClone(input.readerSource);
    swapped.temporal.unitWindows.reverse();
    swapped.temporal.unitWindows[0]!.unitId = input.readerSource.temporal.unitWindows[0]!.unitId;
    swapped.temporal.unitWindows[1]!.unitId = input.readerSource.temporal.unitWindows[1]!.unitId;
    expect(await input.exchange(swapped)).toBeNull();
  });

  it('uses the signed annual context of each monthly window and rejects a substituted year', async () => {
    const input = fixture();
    const original = input.readerSource.temporal.calendar;
    const annualContext = { sajuYear: 2026, pillar: { stem: '병', branch: '오' }, stemTenGod: '식신' };
    const source = { ...input.readerSource, temporal: { ...input.readerSource.temporal, calendar: {
      ...original, segments: original.segments.map(segment => ({ ...segment, annualContext })),
    } } };
    const issued = await input.exchange(source);
    const archived = verifyArchivedSajuProductionIssueProofV1({
      ...input.archive, receipt: { ...input.receipt, proof: issued?.issueProof },
    });
    const grounded = projectSajuCanonicalReaderGroundingV1(archived!.readerSource!, {
      readingId: input.archive.readingId, storedResponseHash: input.archive.storedResponseHash, sajuDomain: 'general',
    });
    expect(grounded.disclosures.every(disclosure => disclosure.text.includes('세운은 병오년'))).toBe(true);
    annualContext.sajuYear = 2025;
    expect(await input.exchange(source)).toBeNull();
  });

  it('projects each signed daeyun interval only into its corresponding Reader windows', async () => {
    const input = fixture();
    const source = structuredClone(input.readerSource);
    const segments = source.temporal.calendar.segments.map(({ startsAt, endsAt, pillar }, index) => ({
      index, startsAt, endsAt, pillar,
    }));
    const marked = {
      ...source,
      temporal: { ...source.temporal, calendar: {
        ...source.temporal.calendar, dayunDisclosureVersion: 'calculated_overlap_v1',
        dayunOverlap: { status: 'resolved' as const, contextId: 'dayun_temporal_' + 'a'.repeat(24), segments },
      } },
    };
    const issued = await input.exchange(marked);
    expect(issued?.issueProof?.readerSource).toEqual(marked);
    const project = (issue: NonNullable<typeof issued>) => {
      const result = verifyArchivedSajuProductionIssueProofV1({
        ...input.archive, receipt: { ...input.receipt, proof: issue.issueProof },
      });
      return projectSajuCanonicalReaderGroundingV1(result!.readerSource!, {
        readingId: input.archive.readingId, storedResponseHash: input.archive.storedResponseHash, sajuDomain: 'general',
      });
    };
    const grounded = project(issued!);
    expect(grounded.disclosures).toHaveLength(4);
    for (const index of [0, 1]) {
      expect(grounded.disclosures[index + 2]?.text).toContain('이 기간에 겹치는 대운은');
      expect(grounded.units[index]?.requiredDisclosureRefs).toEqual([
        grounded.disclosures[index]?.disclosureRef, grounded.disclosures[index + 2]?.disclosureRef,
      ]);
    }
    const unavailable = { ...marked, temporal: { ...marked.temporal, calendar: {
      ...marked.temporal.calendar, dayunOverlap: {
        status: 'unavailable' as const, reasonCode: 'birth_clock_time_unavailable',
      },
    } } };
    const withGap = project((await input.exchange(unavailable))!);
    expect(withGap.disclosures[2]?.text).toContain('대운을 계산할 근거가 부족');
    expect(withGap.units.every(unit => unit.requiredDisclosureRefs.includes(withGap.disclosures[2]!.disclosureRef)))
      .toBe(true);
    segments[0]!.startsAt = '2026-10-30T15:00:00.000Z';
    expect(await input.exchange(marked)).toBeNull();
  });
});

describe('temporal personal PDF from existing signed archive',()=>{
 for(const component of ['year','month'] as const){
  it('keeps stored '+component+' body and original period; rejects substitution',async()=>{
   const f=fixture(component,true),issued=await f.exchange();
   const subjectId=randomUUID(),readingId=f.archive.readingId;
   const row:OfficialReadingRecordAuthorityRowV1={approvedComponent:component,readingId,readingSessionId:randomUUID(),sajuDomain:'general',readingContractVersion:'myeonghwa-product-reading-response-v2',productResponseState:'delivered',responseSnapshotJsonb:f.archive.storedResponse,responseHash:f.archive.storedResponseHash,readerCharacterIds:['seyeon'],completedAt:'2026-12-07T00:00:00.000Z'};
   const input={subjectId,row,receipt:{...f.receipt,proof:issued!.issueProof},trusts:f.archive.trusts};
   const document=await prepareTemporalReadingPdfV1(input);
   expect(document.periodLabel).toBe(component==='year'?'2026년':'2026년 11월');
   expect(document.issuedAt).toBe(row.completedAt);
   expect(document.referenceAt).toBe(f.referenceDateTime);
   expect(document.sections).toEqual([{title:'기간별 해설',paragraphs:['저장된 해설 원문입니다.','두 번째 문장입니다.']},{title:'해설 안내',paragraphs:['기존 안내문']}]);
   await expect(prepareTemporalReadingPdfV1({...input,receipt:{...input.receipt,periodReferenceDateTime:'2026-12-01T00:00:00.000Z'}})).rejects.toThrow();
   await expect(prepareTemporalReadingPdfV1({...input,row:{...row,approvedComponent:'wealth'}})).rejects.toThrow();
   const {readerSource:removed,...retained}=issued!.issueProof!;
   expect(removed).toBeDefined();
   const pruned={...input,receipt:{...input.receipt,proof:retained}};
   await expect(prepareTemporalReadingPdfV1(pruned)).rejects.toThrow();
   const deletedEvidence={component,periodReference:f.referenceDateTime};
   expect(await prepareTemporalReadingPdfV1({...pruned,deletedEvidence})).toEqual(document);
   await expect(prepareTemporalReadingPdfV1({...pruned,deletedEvidence:{...deletedEvidence,periodReference:'2026-12-01T00:00:00.000Z'}})).rejects.toThrow();
  });
 }
 it.skipIf(!process.env.MYEONGHA_READING_PDF_FONT)('authorizes each download and rechecks after render; expired, unknown and other members denied',async()=>{
  const f=fixture('month',true),issued=await f.exchange(),readingId=f.archive.readingId,subjectId=randomUUID(),other=randomUUID();
  const row={component:'month',readingId,readingSessionId:randomUUID(),sajuDomain:'general',readingContractVersion:'myeonghwa-product-reading-response-v2',productResponseState:'delivered',responseSnapshotJsonb:f.archive.storedResponse,responseHash:f.archive.storedResponseHash,readerCharacterId:'seyeon',completedAt:'2026-12-07T00:00:00.000Z',issuedRevisionNo:1,currentRevisionNo:1};
  let current=subjectId,grant=true,policy:'legacy'|'active'|'expired'|'unknown'='legacy',revokeDuringFont=false,readCount=0;
  const pool:PostgresSubjectPoolV1={connect:()=>({
    async query<T>(sql:string,values?:readonly unknown[]){
      let rows:unknown[]=[];
      if(sql.includes('begin_member_subject_context_v1'))rows=[{subjectId:current,subjectKind:'member'}];
      else if(sql.includes('qry_temporal_retention_v1')){if(current===subjectId&&grant)rows=[{retention:{readingId,component:'month',issuedAt:row.completedAt,expiresAt:policy==='legacy'?null:'2027-12-07T00:00:00.000Z',periodReference:f.referenceDateTime,state:policy,evidenceDeleted:false,reportDeleted:false}}]}
      else if(sql.includes('qry_approved_saju_component_record_v1')){expect(values).toEqual([current,readingId,null,true]);readCount++;if(current===subjectId&&grant)rows=[row]}
      else if(sql.includes('qry_approved_saju_source_issue_proof_v1')){expect(values).toEqual([subjectId,readingId]);rows=[{receipt:{...f.receipt,proof:issued!.issueProof}}]}
      else if(!/^(BEGIN|COMMIT|ROLLBACK|SET LOCAL ROLE|select.*assert_myeongha_subject_context_v1)/i.test(sql.trim()))throw Error('Unexpected query '+sql);
      return {rows:rows as T[]};
    },release:vi.fn()
  })};
  const font=readFileSync(process.env.MYEONGHA_READING_PDF_FONT!);
  const server=createIsolatedTemporalReadingPdfHttpV1({origin:'http://127.0.0.1:4173',pool,trusts:f.archive.trusts,verifyRequestIdentity:async r=>r.headers.has('Authorization')?{kind:'member',verifiedAuthUserId:current}:null,readFont:async()=>{if(revokeDuringFont)grant=false;return font}});
  const request=(auth=true)=>server.handleRequest(new Request('http://127.0.0.1:4173'+TEMPORAL_READING_PDF_PATH_V1+'?readingId='+readingId,{headers:auth?{Authorization:'Bearer fixture'}:{}}));
  expect((await request(false))?.status).toBe(401);
  for(const status of ['legacy','active'] as const){policy=status;const pdf=await request();expect(pdf?.status).toBe(200);expect(pdf?.headers.get('Cache-Control')).toContain('no-store');expect(Buffer.from(await pdf!.arrayBuffer()).subarray(0,5).toString()).toBe('%PDF-')}
  expect(readCount).toBe(4);
  current=other;expect((await request())?.status).toBe(404);current=subjectId;
  policy='expired';expect((await request())?.status).toBe(410);
  policy='unknown';expect((await request())?.status).toBe(404);
  policy='active';revokeDuringFont=true;expect((await request())?.status).toBe(404);
  expect((await request())?.status).toBe(404);
 });
});


it.skipIf(process.env.MYEONGHA_TEMPORAL_SIGNED!=='explicit-local-only')('real DB signed temporal delivery',async()=>{
 const config=JSON.parse(readFileSync(process.env.MYEONGHA_NARRATIVE_FIXTURE_FILE!,'utf8'));
 expect(config.database).toBe('myeongha_saju_sandbox_v1');
 expect(config.name).toMatch(/^myeongha-narrative-fixture-[a-f0-9]{12}$/);
 const opts={host:'127.0.0.1',port:config.port,database:config.database};
 const admin=new Pool({...opts,user:'postgres',password:config.password});
 const password=()=>randomBytes(24).toString('hex');
 const issuerPass=password(),readerPass=password();
 let issuer:Pool|undefined,reader:Pool|undefined,browserApi:Pool|undefined;
 try{
  const guard=(await admin.query("select current_database() db, current_setting('server_version_num')::integer version,session_user as actor")).rows[0];
  expect(guard).toEqual({db:'myeongha_saju_sandbox_v1',version:170011,actor:'postgres'});
  await admin.query("create role temporal_fixture_issuer login noinherit password '"+issuerPass+"'; grant myeongha_approved_saju_issuer_executor to temporal_fixture_issuer; create role temporal_fixture_reader login noinherit password '"+readerPass+"'; grant myeongha_approved_saju_pair_reader_executor to temporal_fixture_reader");
  issuer=new Pool({...opts,user:'temporal_fixture_issuer',password:issuerPass});reader=new Pool({...opts,user:'temporal_fixture_reader',password:readerPass});
  const {rows:purchases}=await admin.query("select c.purchase_intent_id,c.subject_id,u.auth_user_id,s.admission->>'approvedOfferId' component from commerce_saju_private.temporal_checkout_retention_v1 c join commerce_saju_private.approved_purchase_scope_v1 s using(purchase_intent_id) join public.subjects u on u.id=c.subject_id order by component");
  expect(purchases.map(p=>p.component)).toEqual(['month','year']);
  const font=readFileSync(process.env.MYEONGHA_READING_PDF_FONT!);
  const results:Array<{readingId:string;component:"year"|"month";request:(path:string)=>ReturnType<ReturnType<typeof createIsolatedTemporalReadingPdfHttpV1>["handleRequest"]>;size:number;session:string;identity:{kind:"member";verifiedAuthUserId:string};trusts:ReturnType<typeof fixture>["archive"]["trusts"]}>=[];
  for(const p of purchases){
   const component=p.component as 'year'|'month',readingId=randomUUID(),session=randomUUID(),attempt=randomUUID(),actor=p.subject_id,intent=p.purchase_intent_id;
   const identity={kind:'member' as const,verifiedAuthUserId:p.auth_user_id};
   const pool=issuer as unknown as PostgresSubjectPoolV1;
   const f=await executePostgresApprovedSajuIssuerTransactionV1({pool,verifiedEvidence:identity,execute:async({client})=>{
    const scope=await readApprovedSajuIssueScopeV1(client,{subjectId:actor,purchaseIntentId:intent,component});
    expect(scope).not.toBeNull();
    const s=scope!,birth=s.birthRevision.birthRevisionRef,sourceHash=s.binding.sourceRequestHash;
    const f=fixture(component,true,{request:s.request,releaseRef:s.releaseRef,sourceBirthRevisionId:birth,sourceBirthInputHash:s.sourceBirthInputHash,readingId,executionAttemptId:attempt});
    const {rows:prepared}=await client.query('select * from public.prepare_approved_component_reading_v1($1,$2,$3,$4,$5,$6,$7)',[actor,intent,component,readingId,session,'test-standard-reader',sourceHash]);
    expect(prepared).toHaveLength(1);
    const {rows:allocated}=await client.query('select * from public.cmd_prepare_approved_saju_attempt_v1($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',[actor,intent,component,readingId,session,attempt,birth,sourceHash,'isolated-fixture','saju',null]);
    expect(allocated).toHaveLength(1);
    const issued=await f.exchange();
    expect(issued?.issueProof).toBeDefined();
    const {rows:committed}=await client.query('select * from public.cmd_finalize_approved_saju_reading_v1($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)',[actor,intent,component,readingId,attempt,randomUUID(),sourceHash,f.receipt.externalRequestRef,f.receipt.engineVersion,f.receipt.nativeReadingId,s.sourceBirthInputHash,JSON.stringify(f.archive.storedResponse),f.archive.storedResponseHash]);
    expect(committed).toHaveLength(1);
    const {rows:bound}=await client.query<{ok:boolean}>('select public.cmd_bind_approved_saju_source_issue_proof_v1($1,$2,$3,$4,$5,$6) ok',[actor,intent,component,readingId,attempt,JSON.stringify(issued!.issueProof)]);
    expect(bound[0]?.ok).toBe(true);
    return f;
   }});
   const server=createIsolatedTemporalReadingPdfHttpV1({origin:'http://127.0.0.1:4173',pool:reader as unknown as PostgresSubjectPoolV1,trusts:f.archive.trusts,verifyRequestIdentity:async r=>r.headers.get('Authorization')==='Bearer fixture'?identity:null,readFont:async()=>font});
   const request=(path:string)=>server.handleRequest(new Request('http://127.0.0.1:4173'+path+'?readingId='+readingId,{headers:{Authorization:'Bearer fixture'}}));
   const meta=await request(TEMPORAL_RETENTION_PATH_V1);
   expect(meta?.status).toBe(200);
   expect((await meta!.json()).data).toMatchObject({component,state:'active',periodReference:f.referenceDateTime,evidenceDeleted:false});
   const pdf=await request(TEMPORAL_READING_PDF_PATH_V1);
   expect(pdf?.status).toBe(200);
   const size=(await pdf!.arrayBuffer()).byteLength;expect(size).toBeGreaterThan(1000);
   results.push({readingId,component,request,size,session,identity,trusts:f.archive.trusts});
  }
  if(process.env.MYEONGHA_V11_COMBINED_RECOVERY==='1'){console.log('COMBINED_TEMPORAL_FIXTURES_READY');return}
  const table='commerce_saju_private.temporal_retention_v1';
  const checkEvidence=async()=>{
   expect((await admin.query("select * from commerce_saju_private.sweep_temporal_retention_v1((select max(evidence_expires_at) from "+table+"))")).rows[0]).toEqual({evidence_count:2,report_count:0});
  };
  const checkReport=async()=>{
   expect((await admin.query("select * from commerce_saju_private.sweep_temporal_retention_v1((select max(report_expires_at) from "+table+"))")).rows[0]).toEqual({evidence_count:0,report_count:2});
  };
  if(process.env.MYEONGHA_TEMPORAL_ANDROID==='1'){
   const apiPass=password();
   await admin.query("create role temporal_fixture_native login noinherit password '"+apiPass+"'; grant myeongha_api_executor to temporal_fixture_native; grant execute on function public.qry_approved_saju_component_record_v1(uuid,uuid,text,boolean),public.qry_approved_saju_reading_history_v1(uuid,timestamptz,timestamptz,uuid,integer) to myeongha_api_executor");
   browserApi=new Pool({...opts,user:'temporal_fixture_native',password:apiPass});
   const who=results[0]!.identity,subject=purchases[0]!.subject_id;
   const {runNarrativeUiRehearsal}=await import('../../../scripts/local/narrative-rehearsal-server.js');
   process.env.MYEONGHA_LOCAL_NARRATIVE_REHEARSAL='explicit-local-only';process.env.MYEONGHA_RUN_NARRATIVE_PG17_FIXTURE='explicit-local-only';
   const unsupported=async()=>{throw Error('TEMPORAL_ONLY')};
   await runNarrativeUiRehearsal({pool:browserApi as unknown as PostgresSubjectPoolV1,ownerId:who.verifiedAuthUserId,otherId:randomUUID(),ownerSubject:subject,otherSubject:randomUUID(),active:async id=>id===who.verifiedAuthUserId,
    purchase:unsupported,cancelBase:unsupported,cancelChapter:unsupported,erase:unsupported,audit:async()=>({}),
    generation:{request:async()=>({state:'held',code:'V1_ROUTE_DISABLED'})},jobs:{read:async()=>({state:'not_found'})},library:{read:async()=>[]},reader:{read:async()=>({state:'not_found'})},
    foundation:{browserScript:'scripts/local/verify-expert-v11-v3-user-browser.mjs',async route(request,identity){
     const u=new URL(request.url);const verifyRequestIdentity=async()=>identity;
     if(u.pathname==='/__narrative_rehearsal/temporal-fixtures'&&identity?.verifiedAuthUserId===who.verifiedAuthUserId)return Response.json({ok:true,data:results.map(r=>({component:r.component,readingId:r.readingId}))});
     if(u.pathname==='/__narrative_rehearsal/temporal-expire'&&request.method==='POST'&&identity?.verifiedAuthUserId===who.verifiedAuthUserId){await checkEvidence();await checkReport();return Response.json({ok:true})}
     const common={request,requestId:randomUUID(),serverTime:new Date().toISOString(),identityEvidenceVerifier:{verifyRequestIdentity},pool:browserApi as unknown as PostgresSubjectPoolV1,approvedSajuArchiveEnabled:true as const};
     if(u.pathname==='/api/readings')return u.searchParams.has('readingId')?handleOfficialReadingRecordRequestV1(common):handleReadingHistoryRequestV1(common);
     return (await createIsolatedTemporalReadingPdfHttpV1({origin:u.origin,pool:reader as unknown as PostgresSubjectPoolV1,trusts:results.flatMap(r=>r.trusts),verifyRequestIdentity,readFont:async()=>font}).handleRequest(request))??undefined;
    }}});
  }else if(process.env.MYEONGHA_TEMPORAL_BROWSER==='1'){
   const apiPass=password();
   await admin.query("create role temporal_fixture_browser login noinherit password '"+apiPass+"'; grant myeongha_api_executor to temporal_fixture_browser; grant execute on function public.qry_approved_saju_component_record_v1(uuid,uuid,text,boolean),public.qry_approved_saju_reading_history_v1(uuid,timestamptz,timestamptz,uuid,integer) to myeongha_api_executor");
   browserApi=new Pool({...opts,user:'temporal_fixture_browser',password:apiPass});
   const browserIdentity=results[0]!.identity,token='fixture.'+password()+'.local';
   expect(results.every(r=>r.identity.verifiedAuthUserId===browserIdentity.verifiedAuthUserId)).toBe(true);
   const verifyRequestIdentity=async(req:Request)=>req.headers.get('authorization')==='Bearer '+token?browserIdentity:null;
   const identityEvidenceVerifier={verifyRequestIdentity};
   const route=async(request:Request)=>{
    const u=new URL(request.url);
    const common={request,requestId:randomUUID(),serverTime:new Date().toISOString(),identityEvidenceVerifier,pool:browserApi as unknown as PostgresSubjectPoolV1,approvedSajuArchiveEnabled:true as const};
    if(u.pathname==='/api/readings')return u.searchParams.has('readingId')?handleOfficialReadingRecordRequestV1(common):handleReadingHistoryRequestV1(common);
    return createIsolatedTemporalReadingPdfHttpV1({origin:u.origin,pool:reader as unknown as PostgresSubjectPoolV1,trusts:results.flatMap(r=>r.trusts),verifyRequestIdentity,readFont:async()=>font}).handleRequest(request);
   };
   const path=(r:typeof results[number])=>'reading-detail.html?'+new URLSearchParams({from:'records',readingId:r.readingId,readingSessionId:r.session,sajuDomain:'general'}).toString();
   await withTemporalBrowserV1(route,{accessToken:token,expiresAt:new Date(Date.now()+3600000).toISOString(),user:{id:browserIdentity.verifiedAuthUserId,email:'temporal-fixture@example.invalid'}},async browser=>{
    for(const r of results){
     await browser.navigate(path(r));
     await browser.wait('document.querySelector("[data-temporal-retention]")?.hidden===false && document.querySelector("[data-temporal-retention-copy]")?.textContent.includes("온라인 열람 기한")');
     const file=await browser.download('myeongha-'+r.component+'-'+r.readingId);expect(file.length).toBeGreaterThan(1000);
     console.log('TEMPORAL_WEB_DOWNLOAD_PASS',r.component,file.length);
    }
    await checkEvidence();
    for(const r of results){
     await browser.navigate(path(r));await browser.wait('document.querySelector("[data-temporal-retention]")?.hidden===false');
     const file=await browser.download('myeongha-'+r.component+'-'+r.readingId);expect(file.length).toBeGreaterThan(1000);
     console.log('TEMPORAL_WEB_REDOWNLOAD_AFTER_EVIDENCE_PASS',r.component);
    }
    await checkReport();
    await browser.wait('document.body.dataset.readingRouteState==="persisted_record_expired" && document.querySelector("[data-official-report]")?.hidden===true');
    for(const r of results){
     await browser.navigate(path(r));await browser.wait('document.body.dataset.readingRouteState==="persisted_record_expired" && document.querySelector("[data-temporal-retention]")?.hidden===true');
     console.log('TEMPORAL_WEB_EXPIRED_PASS',r.component);
    }
   });
  }else{
  await checkEvidence();
  for(const r of results){
   const meta=await r.request(TEMPORAL_RETENTION_PATH_V1);expect((await meta!.json()).data.evidenceDeleted).toBe(true);
   const pdf=await r.request(TEMPORAL_READING_PDF_PATH_V1);expect(pdf?.status).toBe(200);expect((await pdf!.arrayBuffer()).byteLength).toBeGreaterThan(1000);
  }
  await checkReport();
  }
  for(const r of results){expect((await r.request(TEMPORAL_READING_PDF_PATH_V1))?.status).toBe(410);console.log('TEMPORAL_SIGNED_REAL_DB_PDF_PASS',r.component,r.size)}
 }finally{await Promise.all([issuer?.end(),reader?.end(),browserApi?.end(),admin.end()])}
},process.env.MYEONGHA_TEMPORAL_ANDROID==="1"?600000:240000);

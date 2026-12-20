import { describe, it, expect } from 'vitest';
import { randomUUID, generateKeyPairSync } from 'node:crypto';
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { SAJU_EDITORIAL_PRODUCTS_V2 } from '../../../packages/domain/src/saju-editorial-products-v2.js';
import { SAJU_EXPERT_V11_PRODUCTS } from '../../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import type { ChapterId } from './saju-expert-v11-service-adapter.js';
import type { ExpertV11Product } from './saju-expert-v11-consumption.js';
import {
  loadPinnedExpertV11V3, v3Trust, executeV3Child, v3TemporaryRoot, v3Cleanup,
  EXPERT_V11_V3_REQUEST, EXPERT_V11_V3_PIN, v3ResourceProfile, type V3Request
} from './saju-expert-v11-v3-adapter.js';
import { assembleEditorialPlanV2 } from './saju-expert-v11-editorial-plan-v2.js';
import {buildSpecialistWritingCandidateV1} from './saju-customer-specialist-writing-candidate-v1.js';
import {prepareCustomerEditorialPrompt,loadCustomerEditorialQuestions} from './saju-customer-editorial-writer-v1.js';
import {prepareVerifiedSpecialistWritingV1,readVerifiedSpecialistWritingV1} from './saju-customer-prepared-writing-v1.js';
import {projectCustomerSpecialistPlanV1} from './saju-customer-reading-source-v1.js';
import {buildCustomerCharacterFirstPreviewV1} from './saju-customer-character-writing-v1.js';

type Domain = typeof SAJU_EXPERT_V11_PRODUCTS[number]['domain'];
type CoverageTotals = {
  totalSections: number;
  sourceAvailableSections: number;
  partialSections: number;
  needsSourceSections: number;
  topicGroupPairs: number;
  linkedTopicGroupPairs: number;
  sourceAvailableTopicGroupPairs: number;
};

const enabled = process.env.MYEONGHA_EXPERT_V11_EDITORIAL_BATCH_REAL === 'explicit-local-only';
const periodMonths = process.env.MYEONGHA_EXPERT_V11_EDITORIAL_BATCH_MONTHS === '1' ? 1 : 12;
const selectedDomain = process.env.MYEONGHA_EXPERT_V11_EDITORIAL_BATCH_DOMAIN;
const pairProduct = process.env.MYEONGHA_EXPERT_V11_EDITORIAL_PAIR_PRODUCT;
const pairedPlanOutput = process.env.MYEONGHA_EDITORIAL_PAIRED_PLAN_OUTPUT;
const pairedBaseIds = ['wealth.base','business.base','career.base','romance.base'];
const pairContexts = {'business.partner':'colleague','romance.develop':'romantic_partner','marriage.conjugal':'married_couple'} as const;
const syntheticBirth = {
  calendarType: 'solar' as const,
  date: { year: 1974, month: 2, day: 6 },
  time: { known: true as const, hour: 4, minute: 30 },
  sexForTraditionalCalculation: 'male' as const
};

describe.skipIf(!enabled)('specialist 40-product real engine editorial coverage', () => {
  it('generates one signed multi-domain archive and verifies all 40 specialist product projections', async () => {
    const allProducts = SAJU_EDITORIAL_PRODUCTS_V2.filter(p => p.route === 'specialist');
    expect(allProducts).toHaveLength(40);
    if(pairedPlanOutput){
      expect(periodMonths===12&&!pairProduct&&(!selectedDomain||pairedBaseIds.includes(selectedDomain+'.base'))&&
        process.env.NODE_ENV!=='production'&&!process.env.OPENROUTER_API_KEY).toBe(true);
    }
    const products = pairedPlanOutput ? allProducts.filter(p=>pairedBaseIds.includes(p.id)&&(!selectedDomain||p.domain===selectedDomain)) : pairProduct ? allProducts.filter(p => p.id === pairProduct) : selectedDomain ? allProducts.filter(p => p.domain === selectedDomain) : allProducts;
    const pairContext = pairProduct ? pairContexts[pairProduct as keyof typeof pairContexts] : undefined;
    if(pairProduct)expect(pairContext).toBeDefined();
    expect(products.length).toBeGreaterThan(0);
    if(pairedPlanOutput)expect(products.map(p=>p.id).sort()).toEqual(selectedDomain?[selectedDomain+'.base']:[...pairedBaseIds].sort());
    const selectedIds = new Set<string>(products.flatMap(p => p.engineIds));
    const chapters = SAJU_EXPERT_V11_PRODUCTS.map(row => row.id).filter((id): id is ChapterId => selectedIds.has(id));
    expect(chapters).toHaveLength(selectedDomain || pairProduct || pairedPlanOutput ? selectedIds.size : 34);
    expect(chapters.every(id => selectedIds.has(id))).toBe(true);
    const domains = [...new Set<Domain>(chapters.map(id => SAJU_EXPERT_V11_PRODUCTS.find(row => row.id === id)!.domain))];
    const engine = loadPinnedExpertV11V3();
    const sourceKeys = generateKeyPairSync('ed25519');
    const requestKeys = generateKeyPairSync('ed25519');
    const trust = v3Trust(sourceKeys.publicKey, requestKeys.publicKey);
    expect(trust.engineCommit).toBe(EXPERT_V11_V3_PIN);

    const subjectId = randomUUID();
    const request: V3Request = {
      version: EXPERT_V11_V3_REQUEST,
      mode: 'isolated_service_delivery',
      requestId: randomUUID(),
      attemptId: randomUUID(),
      requesterRef: 'myeongha-local-synthetic-validation',
      referenceDateTime: '2026-12-01T00:00:00.000Z',
      period: { startMonth: { year: 2026, month: 12 }, monthCount: periodMonths },
      subject: { personRef: subjectId, birthRevisionId: randomUUID(), birth: syntheticBirth },
      ...(pairContext?{target:{personRef:randomUUID(),birthRevisionId:randomUUID(),relationshipContext:pairContext,birth:{calendarType:'solar' as const,date:{year:1987,month:5,day:29},time:{known:true as const,hour:22,minute:30},sexForTraditionalCalculation:'female' as const}}}:{}),
      domains,
      chapters
    };
    console.log('EDITORIAL_BATCH_BEGIN '+JSON.stringify({domains,periodMonths,products:products.length,chapters:chapters.length}));
    const authorization = engine.authorizeServiceRequest(request, trust, requestKeys.privateKey);
    const root = v3TemporaryRoot(undefined,request);
    const directory = join(root, 'delivery');
    const started = Date.now();
    let heartbeatCount = 0;
    try {
      const metrics = await executeV3Child(
        { operation: 'generate', directory, request, authorization },
        { trust, engineSigningKey: sourceKeys.privateKey, heartbeat: async () => { heartbeatCount++; } }
      );
      console.log('EDITORIAL_ARCHIVE_GENERATED '+JSON.stringify({domains,generatedMs:metrics.generatedMs,verifiedMs:metrics.verifiedMs}));
      const { archive, delivery } = engine.openStoredServiceArchive(directory);
      expect(engine.verifyServiceReceipt(delivery.receipt, request, trust, authorization)).toBe(true);
      const reader = engine.openVerifiedServiceDelivery(
        delivery.receipt, delivery.packets, archive, request, trust, authorization
      );
      console.log('EDITORIAL_ARCHIVE_OPENED '+JSON.stringify({domains}));
      const sourceHash = delivery.receipt.payload.nativeGraphHash;
      const results: Record<string, unknown>[] = [];
      const pairedPlans: string[]=[];

      for (const product of products) {
        expect(product.engineIds.every(id => request.chapters.includes(id as ChapterId))).toBe(true);
        const engineProduct: ExpertV11Product = {
          domain: product.domain as Domain,
          chapterId: product.kind === 'base' ? null : product.id as ChapterId
        };
        const projectionRequest: V3Request = {
          ...request,
          domains: [product.domain as Domain],
          chapters: [...product.engineIds] as ChapterId[]
        };
        const plan = assembleEditorialPlanV2(
          product, engineProduct, projectionRequest, sourceHash, reader
        );
        expect(plan.sections).toHaveLength(product.sections.length);
        expect(plan.sections.map(s => [s.id, s.title])).toEqual(product.sections.map(s => [s.id, s.title]));
        expect(plan.authority).toBe('isolated_test_only');
        expect(plan.maySell).toBe(false);
        expect(plan.engineCommit).toBe(EXPERT_V11_V3_PIN);
        if(request.target){
          expect(plan.fields.every(f=>f.ref.role==='subject'||f.ref.role==='target')).toBe(true);
          expect(plan.nativeTexts.every(t=>t.engineChapter===product.id)).toBe(true);
        }
        for (let sectionIndex = 0; sectionIndex < plan.sections.length; sectionIndex++) {
          expect(plan.sections[sectionIndex]!.topicCoverage.map(t => t.engineChapter))
            .toEqual(product.sections[sectionIndex]!.engineIds as ChapterId[]);
        }
        if(!request.target&&selectedDomain==='wealth'&&product.id==='wealth.base'&&periodMonths===12){
          // Compare the complete writing input, not merely selected field counts.
          // The receipt is bound to the exact original request.
          expect(new Set(request.chapters)).toEqual(new Set(product.engineIds));
          const binding={request,authorization,receipt:delivery.receipt,productId:product.id,engineProduct};
          const expected=(()=>{
            const p=prepareCustomerEditorialPrompt(buildCustomerCharacterFirstPreviewV1(projectCustomerSpecialistPlanV1(plan,'single')),loadCustomerEditorialQuestions().get(product.id)!);
            return {promptHash:p.promptHash,allowed:p.allowed,references:p.references};
          })();
          const path=join(root,'prepared-parity.json');
          const proof=(()=>{
            const prepared=prepareVerifiedSpecialistWritingV1(binding,reader);
            writeFileSync(path,prepared.bytes,{flag:'wx',mode:0o600});
            return prepared.proof;
          })();
          const restored=await readVerifiedSpecialistWritingV1(binding,path,proof);
          expect(restored.prompt.promptHash).toBe(expected.promptHash);
          expect(restored.prompt.allowed).toEqual(expected.allowed);
          expect(restored.prompt.references).toEqual(expected.references);
          await expect(readVerifiedSpecialistWritingV1({...binding,request:{...request,requestId:randomUUID()}},path,proof)).rejects.toThrow('PREPARED_WRITING_BINDING');
          await expect(readVerifiedSpecialistWritingV1(binding,path,{...proof,sha256:'0'.repeat(64)})).rejects.toThrow('PREPARED_WRITING_TRANSFER_INVALID');
          console.log('PREPARED_WRITING_PARITY_PASS '+JSON.stringify({productId:product.id,bytes:proof.bytes,prepareMs:proof.prepareMs}));
        }
        if(pairedPlanOutput){
          const file=pairedPlanOutput+'.'+product.id+'.json';
          writeFileSync(file,JSON.stringify(plan),{encoding:'utf8',flag:'wx',mode:0o600});
          pairedPlans.push(product.id);
        }
        // Only the already verified real single-person plan is used. No model
        // calls or new paid issuance. Measure before promoting the candidate.
        let writingCandidate:Record<string,unknown>|undefined;
        // Held by user decision: no routine evidence reduction experiments.
        if(process.env.MYEONGHA_WRITING_REDUCTION_RESEARCH==='explicit-local-only'&&!request.target&&selectedDomain==='wealth'){
          const started=performance.now();
          const candidate=buildSpecialistWritingCandidateV1(plan);
          const prompt=prepareCustomerEditorialPrompt(candidate.preview,loadCustomerEditorialQuestions().get(product.id)!);
          const bytes=Buffer.byteLength(prompt.system)+Buffer.byteLength(prompt.user);
          const {sourceBinding:_,...candidateMetrics}=candidate.metrics;
          writingCandidate={...candidateMetrics,promptBytes:bytes,withinExistingInputLimit:bytes+4096<=500000,prepareMs:performance.now()-started};
          const {unmappedKeys,...safe}=writingCandidate;
          console.log('SPECIALIST_WRITING_CANDIDATE_PROFILE '+JSON.stringify({productId:product.id,...safe,unmappedKeys:(unmappedKeys as {key:string;count:number}[]).slice(0,30)}));
          expect(candidate.preview.source.sections.map(s=>s.id)).toEqual(plan.sections.map(s=>s.id));
          expect(candidate.preview.source.sourceHash).toBe(sourceHash);
        }
        const result = {
          productId: product.id,
          ...(writingCandidate?{writingCandidate}:{}),
          kind: product.kind,
          domain: product.domain,
          engineChapters: product.engineIds,
          sectionCount: plan.sections.length,
          fields: plan.fields.length,
          nativeTexts: plan.nativeTexts.length,
          coverage: plan.coverageSummary,
          sectionCoverage: plan.sections.map(s => ({
            id: s.id,
            coverage: s.coverage,
            linkedGroups: s.groupCoverage.filter(g => g.meaningfulFieldIds.length > 0).length,
            totalGroups: s.groupCoverage.length,
            sourceGroups: s.groupCoverage.map(g => ({chapter: g.engineChapter, group: g.group, state: g.state, reason: g.reason, fieldCount: g.fieldIds.length, meaningfulCount: g.meaningfulFieldIds.length})),
            topics: s.topicCoverage.map(t => ({
              engineChapter: t.engineChapter,
              coverage: t.coverage,
              linkedGroups: t.linkedGroups.length,
              missingGroups: t.missingGroups.length
            }))
          }))
        };
        results.push(result);
        console.log('SPECIALIST_PRODUCT_PASS ' + JSON.stringify({
          index: results.length,
          total: products.length,
          productId: product.id,
          engineChapters: product.engineIds.length,
          sections: plan.sections.length,
          fields: plan.fields.length,
          nativeTexts: plan.nativeTexts.length,
          coverage: plan.coverageSummary
        }));
      }

      if(pairedPlanOutput){
        writeFileSync(pairedPlanOutput,JSON.stringify({version:'editorial-paired-plan-v2',syntheticOnly:true,
          providerCalls:0,engineCommit:EXPERT_V11_V3_PIN,sourceHash,period:request.period,fixture:syntheticBirth,
          referenceDateTime:request.referenceDateTime,productIds:pairedPlans}),{encoding:'utf8',flag:'wx',mode:0o600});
        console.log('EDITORIAL_PAIRED_PLAN_PASS '+JSON.stringify({products:pairedPlans.length,engineCommit:EXPERT_V11_V3_PIN,providerCalls:0}));
        return;
      }

      const coverage = results.reduce<CoverageTotals>((a, row) => {
        const c = row.coverage as CoverageTotals;
        return {
          totalSections: a.totalSections + c.totalSections,
          sourceAvailableSections: a.sourceAvailableSections + c.sourceAvailableSections,
          partialSections: a.partialSections + c.partialSections,
          needsSourceSections: a.needsSourceSections + c.needsSourceSections,
          topicGroupPairs: a.topicGroupPairs + c.topicGroupPairs,
          linkedTopicGroupPairs: a.linkedTopicGroupPairs + c.linkedTopicGroupPairs,
          sourceAvailableTopicGroupPairs: a.sourceAvailableTopicGroupPairs + c.sourceAvailableTopicGroupPairs
        };
      }, {
        totalSections: 0,
        sourceAvailableSections: 0,
        partialSections: 0,
        needsSourceSections: 0,
        topicGroupPairs: 0,
        linkedTopicGroupPairs: 0,
        sourceAvailableTopicGroupPairs: 0
      });
      const summary = {
        version: 'myeongha-specialist-real-engine-retry-v2',
        periodMonths,
        scope:pairContext?'pair':'single',
        relationshipContext:pairContext??null,
        engineCommit: EXPERT_V11_V3_PIN,
        productCount: results.length,
        engineChapterCount: chapters.length,
        sectionCount: results.reduce((n, r) => n + Number(r.sectionCount), 0),
        fields: results.reduce((n, r) => n + Number(r.fields), 0),
        nativeTexts: results.reduce((n, r) => n + Number(r.nativeTexts), 0),
        coverage,
        resourceProfile:v3ResourceProfile(request),
        engineMetrics: {
          generatedMs: metrics.generatedMs,
          verifiedMs: metrics.verifiedMs,
          peakRssKiB: metrics.peakRssKiB,
          rawBytes:metrics.rawBytes, diskBytes:metrics.diskBytes, heapUsed:metrics.heapUsed,
          maxPacketBytes: metrics.maxPacketBytes,
          packets: metrics.packets,
          heartbeatCount
        },
        elapsedMs: Date.now() - started,
        results
      };
      const outputPath = process.env.MYEONGHA_EXPERT_V11_EDITORIAL_BATCH_OUTPUT ?? `D:/MyeongHa-editorial-real-retry-20261208/specialist-${pairProduct??selectedDomain??'all'}-${pairContext?'pair-':''}${periodMonths}m-scoped-results.json`;
      writeFileSync(outputPath, JSON.stringify(summary, null, 2), 'utf8');
      console.log('SPECIALIST_40_PRODUCT_REAL_ENGINE_PASS ' + JSON.stringify({
        productCount: summary.productCount,
        engineChapterCount: summary.engineChapterCount,
        sectionCount: summary.sectionCount,
        coverage: summary.coverage,
        resourceProfile:summary.resourceProfile,
        engineMetrics: summary.engineMetrics,
        elapsedMs: summary.elapsedMs,
        outputPath
      }));
    } finally {
      v3Cleanup(root);
    }
  }, 2400000);
});

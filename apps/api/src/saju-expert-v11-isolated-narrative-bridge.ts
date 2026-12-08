import {parseSajuNarrativeEvidenceBundleDraft,SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V0} from '../../../packages/contracts/src/saju-narrative-consumption-draft.js';
import {expertV11Digest,reopenExpertV11Isolated,EXPERT_V11_DELIVERY_VERSION} from './saju-expert-v11-service-adapter.js';
import {getSajuNarrativeEngineChapterCandidateV1} from '../../../packages/domain/src/saju-narrative-product-policy-v1.js';

/** Restricted compatibility bridge for a selected single-person V1-supported chapter.
 * No new V1 official meaning is derived. Full V11 source and bounds remain in the encrypted archive.
 */
export async function projectExpertV11ChapterForIsolatedNarrative(input:Parameters<typeof reopenExpertV11Isolated>[0]){
 const b=input.binding;
 if(b.target.kind!=='chapter'||b.counterpartRevisionId||input.stored.request.target)throw Error('EXPERT_V11_SEPARATE_BASE_OR_PAIR_CONTRACT_REQUIRED');
 const candidate=getSajuNarrativeEngineChapterCandidateV1(b.target.chapterId);
 if(candidate?.support!=='supported')throw Error('EXPERT_V11_V1_WRITER_SUPPORT_HELD');
 const projections=await reopenExpertV11Isolated(input);
 const c=projections[0]?.chapter;
 if(projections.length!==1||!c||c.chapterId!==b.target.chapterId)throw Error('EXPERT_V11_CHAPTER_SCOPE');
 const panel=c.panel;
 if(panel.state!=='bounded'||panel.meaningState==='withheld'||panel.coverage!=='bounded'||!panel.paragraphs.length||!panel.claimRefs.length||panel.children.length||panel.pairEvidence.length)throw Error('EXPERT_V11_PANEL_NOT_COMPATIBLE');
 const sourcePayloadHash='sha256:v1:'+expertV11Digest(input.stored.issue);
 const evidenceRefs=[...new Set(panel.claimRefs.map(r=>r.tokenHash))];
 const sourceClaimIds=[...new Set(panel.claimRefs.map(r=>r.claimId))];
 const condition=c.approval.limit;
 if(!condition)throw Error('EXPERT_V11_LIMIT_REQUIRED');
 const units=panel.paragraphs.map((meaning,i)=>({unitId:'expert-v11-'+i,meaning,disposition:'conditional' as const,sourceUnitRefs:[c.panelHash],sourceClaimIds,sourceClaimTypes:[],sourceMethodologyRefs:[],evidenceRefs,applicableConditions:[condition],limitations:[condition],conflictGroupRef:null}));
 const evidence=parseSajuNarrativeEvidenceBundleDraft({schemaVersion:SAJU_NARRATIVE_EVIDENCE_DRAFT_SCHEMA_V0,reportId:b.readingId,
 source:{sourceReadingId:b.readingId,sourceNativeReadingId:input.stored.request.requestId,sourceExecutionAttemptId:b.attemptId,sourceResponseSchemaVersion:EXPERT_V11_DELIVERY_VERSION,sourceResponseState:'delivered',engineDomainId:b.specialtyId,engineSajuDomainId:b.specialtyId,snapshotId:null,interpretationRunId:null,registrySnapshotId:null,semanticSourceHash:null,sourceEvidenceHash:null,officialPlanId:null,officialPlanHash:null,officialReportId:null,officialReportHash:null,sourcePayloadHash,proofRef:sourcePayloadHash,verifierVersion:'synthetic-expert-v11-isolated-v1',engineVersion:String(input.stored.delivery.receipt.directory.engineVersion),ruleSetVersion:null},
 subjectRef:b.subjectId,birthRevisionRef:b.birthRevisionId,domainId:b.specialtyId,temporalScopeRef:null,pairScopeRef:null,pairDirection:null,chapterSupport:{[b.target.chapterId]:'supported'},semanticUnits:units,sourceDisclosures:[],sourceAmbiguities:[],sourceConflictRelations:[],missingInputs:[],unsupportedSemantics:[],prohibitedInferences:[]});
 return {evidence,sectionEvidenceById:{[b.target.chapterId]:units.map(u=>u.unitId)}};
}

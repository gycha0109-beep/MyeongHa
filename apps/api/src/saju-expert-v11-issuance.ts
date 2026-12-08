import { createHash, sign, verify, type KeyObject } from 'node:crypto';
import { SAJU_EXPERT_V11_COMMIT } from '../../../packages/domain/src/saju-expert-v11-product-registry.generated.js';
import {
  EXPERT_V11_DELIVERY_VERSION, EXPERT_V11_ENGINE_VERSION, expertV11Digest,
  type Archive, type Delivery, type Engine, type ExpertV11Binding, type Receipt, type Request, type Trust,
} from './saju-expert-v11-service-adapter.js';
import { requireExpertV11 } from './saju-expert-v11-consumption.js';

export const EXPERT_V11_ISSUANCE_VERSION = 'myeongha-expert-v11-service-issuance-v1';
const signatureDomain = 'myeongha/saju/expert-v11/service-issuance/v1\0';
const manifestDomain = 'myeongha/saju/expert-v11/archive-manifest/v1\0';
const productionAuthorities = new Map<string, never>();
export type ExpertV11Purchase = {
  recordId: string; intentId: string; receiptId: string; editionRef: string;
  userId: string; counterpartConsentId: string | null;
};
export type ExpertV11Issuer = {
  id: string; verificationKey: KeyObject; signingKey: KeyObject;
};
type Registered = { engine: Trust; issuer: Pick<ExpertV11Issuer, 'id' | 'verificationKey'> };
export interface ExpertV11TestTrustRegistry {
  readonly mode: 'test';
  resolve(issuerId: string): Registered | undefined;
}

export function registeredExpertV11Trust(mode: 'test' | 'production', authority?: Registered): Registered {
  if (mode === 'production') {
    const found = productionAuthorities.get(authority?.issuer.id ?? '');
    requireExpertV11(found, 'EXPERT_V11_PRODUCTION_ISSUANCE_HELD');
    return found;
  }
  requireExpertV11(mode === 'test' && process.env.NODE_ENV !== 'production'
    && (process.env.MYEONGHA_EXPERT_V11_VALIDATION === 'explicit-local-only'
      || process.env.MYEONGHA_EXPERT_V11_DB === 'explicit-local-only'), 'EXPERT_V11_TEST_AUTHORITY_ONLY');
  requireExpertV11(authority && authority.engine.engineCommit === SAJU_EXPERT_V11_COMMIT
    && authority.engine.issuer === 'saju-engine-synthetic' && authority.engine.audience === 'myeongha-adapter-synthetic'
    && authority.engine.keyId.startsWith('synthetic-') && authority.issuer.id.startsWith('isolated-')
    && [authority.engine.verificationKey, authority.issuer.verificationKey].every(
      key => key.type === 'public' && key.asymmetricKeyType === 'ed25519')
    && !authority.engine.verificationKey.equals(authority.issuer.verificationKey), 'EXPERT_V11_UNREGISTERED_TRUST');
  return authority;
}

/** Composition pin. Callers of a verifier cannot register keys by changing the receipt. */
export function createExpertV11TestTrustRegistry(config: Registered): ExpertV11TestTrustRegistry {
  const approved = registeredExpertV11Trust('test', config);
  const authority = Object.freeze({ engine: Object.freeze({ ...approved.engine }),
    issuer: Object.freeze({ id: approved.issuer.id, verificationKey: approved.issuer.verificationKey }) });
  return Object.freeze({ mode: 'test', resolve: (issuerId: string) => issuerId === authority.issuer.id ? authority : undefined });
}

type Signed<T> = { payload: T; signature: string };
function signed<T>(domain: string, payload: T, key: KeyObject): Signed<T> {
  return { payload, signature: sign(null, Buffer.from(domain + expertV11Digest(payload)), key).toString('base64url') };
}
function signatureValid<T>(domain: string, value: Signed<T>, key: KeyObject) {
  return typeof value.signature === 'string' && /^[A-Za-z0-9_-]{86}$/u.test(value.signature)
    && verify(null, Buffer.from(domain + expertV11Digest(value.payload)), key, Buffer.from(value.signature, 'base64url'));
}
type Scope = { binding: ExpertV11Binding; purchase: ExpertV11Purchase; request: Request };
type Manifest = {
  version: 'myeongha-expert-v11-archive-manifest-v1'; authority: 'isolated_test_only';
  issuer: string; engineIssuer: string; engineAudience: string; engineKeyId: string; engineCommit: string;
  engineVersion: typeof EXPERT_V11_ENGINE_VERSION; deliveryVersion: typeof EXPERT_V11_DELIVERY_VERSION;
  archiveId: string; archiveHash: string; rawBytes: number; sourceEnvelopeHash: string;
  scopeHash: string; requestHash: string; receiptHash: string;
  packetSetHash: string; packetCount: number;
};
export type ExpertV11Manifest = Signed<Manifest>;
export const expertV11RawHash = (raw: Buffer) => createHash('sha256').update(raw).digest('hex');

export function verifyAndSignExpertV11Manifest(input: Scope & {
  engine: Engine; trust: Trust; issuer: ExpertV11Issuer; registry: ExpertV11TestTrustRegistry; archive: Archive; delivery: Delivery;
}) {
  const { binding, purchase, request, trust, issuer, archive, delivery, engine } = input;
  registeredExpertV11Trust('test', { engine: trust, issuer });
  requireExpertV11(delivery.receipt.directory.engineVersion === EXPERT_V11_ENGINE_VERSION,
    'EXPERT_V11_ENGINE_VERSION');
  // This call replays raw, envelope, signature and the complete packet set independently from storage.
  engine.openVerifiedDelivery(delivery.receipt, delivery.packets, archive, request, trust);
  const manifest = signed<Manifest>(manifestDomain, {
    version: 'myeongha-expert-v11-archive-manifest-v1', authority: 'isolated_test_only', issuer: issuer.id,
    engineIssuer: trust.issuer, engineAudience: trust.audience, engineKeyId: trust.keyId,
    engineCommit: SAJU_EXPERT_V11_COMMIT, engineVersion: EXPERT_V11_ENGINE_VERSION,
    deliveryVersion: EXPERT_V11_DELIVERY_VERSION, archiveId: binding.attemptId, archiveHash: expertV11RawHash(archive.raw),
    rawBytes: archive.raw.length, sourceEnvelopeHash: expertV11Digest(archive.envelope),
    scopeHash: expertV11Digest({ binding, purchase }), requestHash: expertV11Digest(request),
    receiptHash: expertV11Digest(delivery.receipt),
    packetSetHash: expertV11Digest([...delivery.packets.keys()].sort()), packetCount: delivery.packets.size,
  }, issuer.signingKey);
  verifyExpertV11Manifest({ ...input, manifest, receipt: delivery.receipt });
  return manifest;
}

export function verifyExpertV11Manifest(input: Scope & {
  engine: Engine; trust: Trust; issuer: Registered['issuer']; registry: ExpertV11TestTrustRegistry;
  manifest: ExpertV11Manifest; receipt: Receipt;
}) {
  const { binding, purchase, request, trust, issuer, manifest, receipt, engine } = input;
  const p = manifest.payload;
  const approved = registeredExpertV11Trust(input.registry.mode, input.registry.resolve(p.issuer));
  requireExpertV11(approved.issuer.verificationKey.equals(issuer.verificationKey)
    && approved.engine.verificationKey.equals(trust.verificationKey) && approved.engine.issuer === trust.issuer
    && approved.engine.audience === trust.audience && approved.engine.keyId === trust.keyId
    && approved.engine.engineCommit === trust.engineCommit, 'EXPERT_V11_UNREGISTERED_TRUST');
  requireExpertV11(p.version === 'myeongha-expert-v11-archive-manifest-v1' && p.authority === 'isolated_test_only'
    && p.issuer === issuer.id && p.engineCommit === SAJU_EXPERT_V11_COMMIT && p.engineIssuer === trust.issuer
    && p.engineAudience === trust.audience && p.engineKeyId === trust.keyId && p.engineVersion === EXPERT_V11_ENGINE_VERSION
    && p.deliveryVersion === EXPERT_V11_DELIVERY_VERSION && p.archiveId === binding.attemptId
    && p.scopeHash === expertV11Digest({ binding, purchase }) && p.requestHash === expertV11Digest(request)
    && p.receiptHash === expertV11Digest(receipt) && p.archiveHash === receipt.directory.archiveHash
    && p.sourceEnvelopeHash === receipt.payload.sourceReceiptHash && receipt.directory.engineVersion === p.engineVersion
    && engine.verifyDeliveryReceipt(receipt, request, trust)
    && signatureValid(manifestDomain, manifest, issuer.verificationKey), 'EXPERT_V11_MANIFEST_INVALID');
}

export type ExpertV11ArtifactBindings = { planHash: string; renderHash: string; groundingHash: string; artifactHash: string };
type Issuance = Omit<Scope, 'request'> & ExpertV11ArtifactBindings & {
  version: typeof EXPERT_V11_ISSUANCE_VERSION; authorization: 'isolated_test_only'; manifestHash: string;
  engine: Pick<Manifest, 'engineIssuer' | 'engineAudience' | 'engineKeyId' | 'engineVersion' | 'engineCommit' | 'deliveryVersion'>;
  raw: Pick<Manifest, 'archiveId' | 'archiveHash' | 'sourceEnvelopeHash' | 'receiptHash'>;
  requestId: string; requestHash: string;
  issuer: string; artifactId: string; officialIssueAuthorized: false; maySell: false;
};
export type ExpertV11Issuance = Signed<Issuance>;
type IssuanceInput = Parameters<typeof verifyExpertV11Manifest>[0] & { artifact: ExpertV11ArtifactBindings };

function issuancePayload(input: IssuanceInput): Issuance {
  const { binding, purchase, request, manifest, issuer, artifact } = input;
  const { engineIssuer, engineAudience, engineKeyId, engineVersion, engineCommit, deliveryVersion,
    archiveId, archiveHash, sourceEnvelopeHash, receiptHash } = manifest.payload;
  requireExpertV11([artifact.planHash, artifact.renderHash, artifact.groundingHash, artifact.artifactHash]
    .every(hash => /^[a-f0-9]{64}$/u.test(hash)), 'EXPERT_V11_ARTIFACT_BINDING_INVALID');
  return { ...artifact, version: EXPERT_V11_ISSUANCE_VERSION, authorization: 'isolated_test_only',
    binding, purchase, requestId: request.requestId, requestHash: expertV11Digest(request),
    manifestHash: expertV11Digest(manifest), engine: {
      engineIssuer, engineAudience, engineKeyId, engineVersion, engineCommit, deliveryVersion,
    }, raw: { archiveId, archiveHash, sourceEnvelopeHash, receiptHash }, issuer: issuer.id,
    artifactId: binding.attemptId, officialIssueAuthorized: false, maySell: false };
}

export function signExpertV11Issuance(input: IssuanceInput & { issuer: ExpertV11Issuer }): ExpertV11Issuance {
  verifyExpertV11Manifest(input);
  const issuance = signed(signatureDomain, issuancePayload(input), input.issuer.signingKey);
  verifyExpertV11Issuance(input, issuance);
  return issuance;
}

export function verifyExpertV11Issuance(input: IssuanceInput, issuance: ExpertV11Issuance) {
  verifyExpertV11Manifest(input);
  requireExpertV11(expertV11Digest(issuance.payload) === expertV11Digest(issuancePayload(input))
    && signatureValid(signatureDomain, issuance, input.issuer.verificationKey), 'EXPERT_V11_ISSUANCE_INVALID');
}

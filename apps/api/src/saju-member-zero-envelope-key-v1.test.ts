import {describe,it,expect} from 'vitest';
import {createMemberZeroPublicWrapProviderV1,createMemberZeroPrivateUnwrapProviderV1} from './saju-member-zero-envelope-key-v1.js';
import {encryptSajuNarrativeArtifactBodyV1,decryptSajuNarrativeArtifactBodyV1} from './saju-narrative-artifact-crypto-v1.js';
const identity={subjectId:'fixture-subject',readingId:'fixture-order',artifactId:'fixture-order',originatingGrantId:'fixture-order',target:{kind:'base' as const},sourcePayloadHash:'a'.repeat(64),editionRef:'member-zero-v1:wealth.base'};
describe('member zero asymmetric archive encryption',()=>{
 it('issues with public key only and opens with the private key, without sharing a secret between clouds',async()=>{
  const pair=await crypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['encrypt','decrypt']);
  const pub=JSON.stringify(await crypto.subtle.exportKey('jwk',pair.publicKey)),priv=JSON.stringify(await crypto.subtle.exportKey('jwk',pair.privateKey));
  const issuer=createMemberZeroPublicWrapProviderV1('member-zero-fixture',pub),reader=createMemberZeroPrivateUnwrapProviderV1('member-zero-fixture',priv);
  const encrypted=await encryptSajuNarrativeArtifactBodyV1({identity,plaintext:'report and PDF',keyProvider:issuer});
  expect(await decryptSajuNarrativeArtifactBodyV1({identity,encrypted,keyProvider:reader})).toBe('report and PDF');
  await expect(decryptSajuNarrativeArtifactBodyV1({identity:{...identity,subjectId:'other'},encrypted,keyProvider:reader})).rejects.toThrow();
  await expect(decryptSajuNarrativeArtifactBodyV1({identity,encrypted,keyProvider:issuer})).rejects.toThrow();
  expect(()=>createMemberZeroPublicWrapProviderV1('member-zero-fixture',priv)).toThrow();
  const other=await encryptSajuNarrativeArtifactBodyV1({identity,plaintext:'report and PDF',keyProvider:issuer});
  expect(other.keyRef).not.toBe(encrypted.keyRef);
 });
});


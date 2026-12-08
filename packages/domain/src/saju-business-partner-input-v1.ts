export const BUSINESS_PARTNER_ROLES=['capital','production','responsibility','coordination'] as const;
export type BusinessPartnerRole=typeof BUSINESS_PARTNER_ROLES[number];
export type BusinessPartnerSelection={targetPersonId:string;subjectRoles:readonly BusinessPartnerRole[];targetRoles:readonly BusinessPartnerRole[];resourceArrangement:'shared'|'separate'};
export const BUSINESS_PARTNER_ROLE_LABELS:Record<BusinessPartnerRole,string>={capital:'자금 관리',production:'상품·서비스 생산 및 실행',responsibility:'사업 책임 및 운영',coordination:'의사결정 및 조율'};
export function parseBusinessPartnerSelection(value:unknown):BusinessPartnerSelection{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('BUSINESS_PARTNER_SELECTION_REQUIRED');
 const q=value as Record<string,unknown>;
 const roles=(v:unknown):readonly BusinessPartnerRole[]=>{
  if(!Array.isArray(v)||!v.length||new Set(v).size!==v.length||!v.every(x=>typeof x==='string'&&(BUSINESS_PARTNER_ROLES as readonly string[]).includes(x)))throw Error('BUSINESS_PARTNER_ROLES_REQUIRED');
  return [...v] as BusinessPartnerRole[];
 };
 if(typeof q.targetPersonId!=='string'||!q.targetPersonId.trim()||(q.resourceArrangement!=='shared'&&q.resourceArrangement!=='separate'))throw Error('BUSINESS_PARTNER_SELECTION_REQUIRED');
 return {targetPersonId:q.targetPersonId,subjectRoles:roles(q.subjectRoles),targetRoles:roles(q.targetRoles),resourceArrangement:q.resourceArrangement};
}

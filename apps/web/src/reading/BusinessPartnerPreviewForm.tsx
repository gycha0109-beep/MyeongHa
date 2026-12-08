import {useState} from 'react';
import {BUSINESS_PARTNER_ROLES,BUSINESS_PARTNER_ROLE_LABELS,parseBusinessPartnerSelection,type BusinessPartnerRole,type BusinessPartnerSelection} from '../../../../packages/domain/src/saju-business-partner-input-v1.js';

export type BusinessPartnerPreviewPort={
 readonly targets:readonly {id:string;label:string}[];
 prepare(selection:BusinessPartnerSelection):Promise<{chapters:readonly {title:string;coverage:'linked'|'partial'|'missing'}[];maySell:false}>;
};
export function BusinessPartnerPreviewForm({port}:{port:BusinessPartnerPreviewPort}){
 const [targetPersonId,setTarget]=useState('');
 const [subjectRoles,setSubjectRoles]=useState<BusinessPartnerRole[]>([]);
 const [targetRoles,setTargetRoles]=useState<BusinessPartnerRole[]>([]);
 const [resourceArrangement,setArrangement]=useState<''|'shared'|'separate'>('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [result,setResult]=useState<Awaited<ReturnType<BusinessPartnerPreviewPort['prepare']>>|null>(null);
 const changeRole=(roles:BusinessPartnerRole[],role:BusinessPartnerRole)=>roles.includes(role)?roles.filter(r=>r!==role):[...roles,role];
 const clear=()=>{setResult(null);setError('')};
 return <section className="saju-design-card" aria-labelledby="business-partner-preview-title">
  <h3 id="business-partner-preview-title">태겸 · 동업 궁합</h3>
  <p>테스트용 입력 화면입니다. 결제하거나 정식 해설서를 발급하지 않습니다.</p>
  <form onSubmit={async event=>{
   event.preventDefault();if(busy)return;clear();
   try{
    const selection=parseBusinessPartnerSelection({targetPersonId,subjectRoles,targetRoles,resourceArrangement});
    if(!port.targets.some(t=>t.id===selection.targetPersonId))throw Error('Invalid counterpart');
    setBusy(true);const response=await port.prepare(selection);
    if(response.maySell!==false)throw Error('Preview only');
    setResult(response);
   }catch{setError('입력 정보를 확인해 주세요. 동업 궁합 자료를 준비하지 못했습니다.')}finally{setBusy(false)}
  }}>
   <div className="saju-field"><label htmlFor="business-partner-target">동업 상대</label>
    <select id="business-partner-target" required value={targetPersonId} disabled={busy} onChange={e=>{setTarget(e.target.value);setTargetRoles([]);clear()}}>
     <option value="">상대를 선택하세요</option>{port.targets.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}
    </select>
   </div>
   {([{label:'내 사업 역할',roles:subjectRoles,set:setSubjectRoles},{label:'상대의 사업 역할',roles:targetRoles,set:setTargetRoles}]).map(group=><fieldset key={group.label} disabled={busy}><legend>{group.label} (복수 선택 가능)</legend>
    {BUSINESS_PARTNER_ROLES.map(role=><label key={role}><input type="checkbox" checked={group.roles.includes(role)} onChange={()=>{group.set(changeRole(group.roles,role));clear()}}/>{BUSINESS_PARTNER_ROLE_LABELS[role]}</label>)}
   </fieldset>)}
   <div className="saju-field"><label htmlFor="business-partner-resources">자금 관리 방식</label>
    <select id="business-partner-resources" required value={resourceArrangement} disabled={busy} onChange={e=>{const v=e.target.value;setArrangement(v==='shared'||v==='separate'?v:'');clear()}}>
     <option value="">선택하세요</option><option value="shared">공동 자금으로 운영</option><option value="separate">각자 자금을 관리</option>
    </select>
   </div>
   <button type="submit" className="saju-primary-button" disabled={busy||!targetPersonId||!subjectRoles.length||!targetRoles.length||!resourceArrangement}>{busy?'확인 중…':'해설 자료 확인'}</button>
   {error&&<p role="alert">{error}</p>}
   {result&&<section aria-label="해설 자료 확인 결과"><p>해설서 생성 전 확인 결과입니다.</p><ul>{result.chapters.map(c=><li key={c.title}>{c.title}: {c.coverage==='linked'?'자료 연결':c.coverage==='partial'?'일부 자료 연결':'확인할 자료 없음'}</li>)}</ul></section>}
  </form>
 </section>
}

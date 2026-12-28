export const CONTACT_CATEGORIES = [
  ['service','서비스 이용'],['payment','결제 · 이용권'],['account','계정 · 로그인'],['bug','오류 신고'],['other','기타 문의'],
] as const;
export type ContactDraft = {category:string;name:string;email:string;subject:string;message:string;consent:boolean};
export function validateContact(d:ContactDraft):string|null {
  if(!CONTACT_CATEGORIES.some(([key])=>key===d.category))return '문의 유형을 선택해주세요.';
  if(!d.name.trim())return '이름 또는 호칭을 입력해주세요.';
  if(!d.email.trim())return '답변받을 이메일을 입력해주세요.';
  if(!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/u.test(d.email.trim()))return '올바른 이메일 주소를 입력해주세요.';
  if(d.subject.trim().length<4)return '제목을 4자 이상 입력해주세요.';
  if(d.message.trim().length<10)return '문의 내용을 10자 이상 입력해주세요.';
  if(!d.consent)return '문의 처리 및 답변을 위한 동의가 필요합니다.';
  return null;
}
export async function sendMobileContact(origin:string,bearer:string,draft:ContactDraft,submissionId:string,request:typeof fetch=fetch):Promise<{sent:boolean;message:string}> {
  const invalid=validateContact(draft);
  if(invalid)return {sent:false,message:invalid};
  try {
    const response=await request(origin+'/api/contact',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json',Authorization:'Bearer '+bearer},body:JSON.stringify({...draft,submissionId,company:''})});
    const result=await response.json().catch(()=>null);
    if(response.status===200&&result?.ok===true&&result?.code==='SENT')return {sent:true,message:'문의가 정상 접수되었습니다. 입력하신 이메일로 답변드리겠습니다.'};
    if(response.status===401||response.status===403)return {sent:false,message:'세션이 만료되었거나 접근이 거부되었습니다. 다시 로그인한 뒤 문의해주세요.'};
    if(response.status===429)return {sent:false,message:'잠시 후 다시 시도해주세요.'};
    if(response.status===502||response.status===503)return {sent:false,message:'현재 문의 메일을 전송할 수 없습니다. 잠시 후 다시 시도해주세요.'};
    return {sent:false,message:'문의 접수에 실패했습니다. 입력 내용을 확인한 뒤 다시 시도해주세요.'};
  } catch {
    return {sent:false,message:'네트워크 오류가 발생했습니다. 연결을 확인한 뒤 다시 시도해주세요.'};
  }
}

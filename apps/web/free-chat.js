import {getMemberAccessToken,readMemberSession,readGuestBearer,normalizeGuestBearer,invalidateGuestSession} from './product-auth.js';

const PEOPLE=[{"key": "seorin", "name": "서린", "tone": "과거와 지금의 흐름을 차분하게 연결해 설명합니다.", "src": "/assets/characters/seorin-portrait-v2.webp"}, {"key": "seyeon", "name": "세연", "tone": "부드럽게 흐름을 풀어 설명합니다.", "src": "/assets/characters/seyeon-portrait-v2.webp"}, {"key": "yeoul", "name": "여울", "tone": "돌려 말하지 않고 필요한 지점부터 봅니다.", "src": "/assets/characters/yeoul-portrait-v2.webp"}, {"key": "baekheon", "name": "백헌", "tone": "구조와 선택을 단정하게 짚습니다.", "src": "/assets/characters/baekheon-portrait-v2.webp"}, {"key": "rahyeon", "name": "라현", "tone": "겉보다 실제로 흔들리는 지점을 읽습니다.", "src": "/assets/characters/rahyeon-portrait-v2.webp"}, {"key": "mira", "name": "미라", "tone": "과장 없이 지금 쓸 수 있는 정보부터 봅니다.", "src": "/assets/characters/mira-portrait-v2.webp"}, {"key": "taegyeom", "name": "태겸", "tone": "낙관보다 확인되는 구조와 행동을 봅니다.", "src": "/assets/characters/taegyeom-portrait-v2.webp"}, {"key": "yunho", "name": "윤호", "tone": "구조와 시기를 차례대로 정리합니다.", "src": "/assets/characters/yunho-portrait-v2.webp"}, {"key": "doyoon", "name": "도윤", "tone": "복잡한 설명보다 걸리는 부분부터 시작합니다.", "src": "/assets/characters/doyoon-portrait-v2.webp"}];const find=k=>PEOPLE.find(p=>p.key===k)||PEOPLE[0];const $=id=>document.getElementById(id);let selected='seorin',active=crypto.randomUUID(),lastNotice=false;let threads=[], state=null, busy=false, status='', hold=null;
active=crypto.randomUUID();
function el(tag,cls,text){let e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function av(key){let i=el('img','av');i.src=find(key).src;i.alt=find(key).name;return i}
function current(){return threads.find(t=>t.id===active)||{id:active,label:'새 대화',group:'오늘',messages:[]}}
const errors={AUTH_REQUIRED:'로그인이 필요합니다.',MEMBER_REQUIRED:'로그인이 필요합니다.',CREDIT_INSUFFICIENT:'크레딧이 부족합니다.',BIRTH_REQUIRED:'마이페이지에서 출생정보를 먼저 등록해 주세요.',BIRTH_CHANGED:'출생정보가 변경되었습니다. 다시 질문해 주세요.',CALCULATION_MISMATCH:'명식 계산을 확인할 수 없습니다. 다시 시도해 주세요.',BUSY:'다른 답변을 작성하는 중입니다.',DELETED:'이미 삭제된 대화입니다.',CONFLICT:'요청이 충돌했습니다. 새 메시지를 보내주세요.',RATE_LIMITED:'잠시 후 다시 시도해 주세요.'};
const currentOwner=()=>readMemberSession()?.user?.id??null;
let owner=null;
function login(){state=null;threads=[];hold=null;status='';$('input').value='';render();location.href='/auth.html?next=free-chat.html'}
async function currentToken(){
 const token=await getMemberAccessToken();
 if(!token||!currentOwner()||currentOwner()!==owner){login();throw Error('로그인이 필요합니다.')}
 return token;
}
async function requestApi(path,payload,token){
 const r=await fetch('/api/free-chat'+path,{method:payload===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,...(payload===undefined?{}:{'Content-Type':'application/json'})},...(payload===undefined?{}:{body:JSON.stringify(payload)}),cache:'no-store',credentials:'same-origin'});
 const j=await r.json().catch(()=>({}));
 if(currentOwner()!==owner){login();throw Error('로그인이 변경되었습니다.')}
 return {r,j};
}
async function canonicalSetup(){
 // Verified hosted Member but no current application Subject: use exactly the
 // existing guest-to-member registration, never an admin or direct DB write.
 const register=async()=>{
   const token=await currentToken();
   const check=await requestApi('/state',undefined,token);
   if(check.r.ok&&check.j.ok===true)return check;
   if(check.j.error?.code!=='MEMBER_SETUP_REQUIRED')return check;
   let guest=readGuestBearer();
   if(!guest){
     const boot=await fetch('/api/session/bootstrap',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',credentials:'same-origin',cache:'no-store'});
     const b=await boot.json().catch(()=>({}));
     guest=normalizeGuestBearer(b.data?.guestSession?.bearerToken);
     if(!boot.ok||b.ok!==true||!guest)throw Error('회원 정보를 준비하지 못했습니다. 잠시 후 다시 로그인해 주세요.');
   }
   if(currentOwner()!==owner){login();throw Error('로그인이 변경되었습니다.')}
   const promoted=await fetch('/api/auth/promote-guest',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,'X-MyeongHa-Guest-Bearer':guest},body:'{}',credentials:'same-origin',cache:'no-store'});
   const result=await promoted.json().catch(()=>({}));
   if(currentOwner()!==owner){login();throw Error('로그인이 변경되었습니다.')}
   if(promoted.ok&&result.ok===true){invalidateGuestSession(guest)}
   // If another tab completed registration, read its canonical state; never merge.
   if(!promoted.ok&&result.error?.code!=='GUEST_MERGE_REQUIRED')throw Error('회원 정보를 준비하지 못했습니다. 잠시 후 다시 로그인해 주세요.');
   return requestApi('/state',undefined,await currentToken());
 };
 if(navigator.locks?.request)return navigator.locks.request('myeongha.free-chat-member-setup:'+owner,{mode:'exclusive'},register);
 return register();
}
async function api(path,payload){
 let {r,j}=await requestApi(path,payload,await currentToken());
 if(path==='/state'&&r.status===409&&j.error?.code==='MEMBER_SETUP_REQUIRED')({r,j}=await canonicalSetup());
 if(r.status===401||r.status===403){login();throw Error('로그인이 필요합니다.')}
 if(!r.ok||j.ok!==true)throw Error(errors[j.error?.code]||'답변을 연결하지 못했습니다. 같은 요청을 다시 시도할 수 있습니다.');
 return j.data;
}
function profileLabel(){return '내 출생정보'}
function selectRender(){let p=find(selected),b=$('select');b.replaceChildren(av(selected));let txt=el('div');txt.append(el('div','person-name',p.name),el('div','change','캐릭터 변경 ﹀'));b.append(txt);$('choices').replaceChildren();for(let x of PEOPLE){let b=el('button','choice');b.type='button';b.setAttribute('aria-selected',String(x.key===selected));b.append(av(x.key));let tx=el('div');tx.append(el('strong','',x.name),el('small','',x.tone));b.append(tx);if(x.key===selected)b.append(el('span','check','✓'));b.onclick=()=>{selected=x.key;saveDraft();selectRender();closePicker();if(!current().messages.length)renderChat()};$('choices').append(b)}}
let menuId=null,historyAction=null;
function renderHistory(){let h=$('history');h.replaceChildren();h.append(el('div','day','대화 기록'));for(let t of threads){let row=el('div','history-entry'+(t.id===active?' active':''));let b=el('button','item'+(t.id===active?' active':''),t.label);b.type='button';b.title=t.label;b.onclick=()=>{if(busy)return;saveDraft();active=t.id;hold=null;status='';restoreDraft();menuId=null;render();$('sidebar').classList.remove('mobile-aside')};let more=el('button','history-more','···');more.type='button';more.title='대화 관리';more.setAttribute('aria-label',t.label+' 대화 관리');more.setAttribute('aria-expanded',String(menuId===t.id));more.disabled=busy;more.onclick=e=>{e.stopPropagation();menuId=menuId===t.id?null:t.id;renderHistory()};row.append(b,more);if(menuId===t.id){let m=el('div','history-menu');let rename=el('button','','제목 수정'),remove=el('button','danger','삭제');rename.type=remove.type='button';rename.onclick=()=>showHistoryDialog(t,'rename');remove.onclick=()=>showHistoryDialog(t,'delete');m.append(rename,remove);row.append(m)}h.append(row)}}
function showHistoryDialog(t,action){if(busy)return;historyAction={id:t.id,action};menuId=null;renderHistory();$('historyDialogTitle').textContent=action==='rename'?'대화 제목 수정':'대화 삭제';$('historyDialogCopy').textContent=action==='rename'?'기록에서 알아보기 쉬운 이름으로 변경할 수 있습니다.':'“'+t.label+'” 대화를 삭제하시겠습니까? 삭제한 대화는 복구할 수 없습니다.';$('historyTitleLabel').hidden=action!=='rename';$('historyTitleInput').required=action==='rename';$('historyTitleInput').value=action==='rename'?t.label:'';$('historyError').textContent='';$('historyConfirm').textContent=action==='rename'?'저장':'삭제';$('historyConfirm').classList.toggle('danger',action==='delete');$('historyDialog').showModal();if(action==='rename')$('historyTitleInput').select()}
$('historyCancel').onclick=()=>$('historyDialog').close();
$('historyForm').onsubmit=async e=>{e.preventDefault();if(!historyAction||busy)return;const {id,action}=historyAction;$('historyConfirm').disabled=true;try{const result=await api('/thread/'+action,action==='rename'?{id,title:$('historyTitleInput').value}:{id});state=result;threads=state.threads;if(action==='delete'){drafts.delete(id);if(active===id){active=crypto.randomUUID();hold=null;status='';$('input').value=''}}$('historyDialog').close();historyAction=null;render();$('input').oninput()}catch(e){$('historyError').textContent=e.message}finally{$('historyConfirm').disabled=false}};
document.addEventListener('click',e=>{if(menuId&&!e.target.closest('.history-entry')){menuId=null;renderHistory()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menuId){menuId=null;renderHistory()}});
const drafts=new Map();
function saveDraft(){drafts.set(active,$('input').value)}
function restoreDraft(){$('input').value=drafts.get(active)||'';$('input').oninput?.()}
function renderChat(){let c=$('conversation');c.replaceChildren();let t=current();if(!t.messages.length&&!hold){let e=el('div','empty');e.append(av(selected),el('h2','',find(selected).name+'에게 무엇이든 물어보세요'),el('p','','주제를 고르지 않고 자신의 고민을 편하게 이야기할 수 있습니다.'));c.append(e)}else{c.append(el('div','date','오늘'));for(let m of t.messages){let row=el('div','msg '+m.role);if(m.role==='assistant'){row.append(av(m.char));let q=el('div','content');q.append(el('div','author',find(m.char).name),el('div','text',m.text));if(m.engineHash)q.append(el('div','stamp','명하 명식 기반 답변'));row.append(q)}else row.append(el('div','text',m.text));c.append(row)}}if(hold&&hold.threadId===active){let row=el('div','msg user');row.append(el('div','text',hold.text));c.append(row)}if(status)c.append(el('div','notice',status));$('scroll').scrollTop=$('scroll').scrollHeight}
function render(){selectRender();renderHistory();renderChat();$('balance').textContent=state?state.balance.toLocaleString('ko-KR')+' 크레딧':'불러오는 중';$('profileButton').textContent=profileLabel()||'출생정보';$('send').disabled=busy||!$('input').value.trim()||!state;$('new').disabled=busy;$('profileButton').disabled=busy;}
function closePicker(){$('picker').hidden=true;$('select').setAttribute('aria-expanded','false')}
$('select').onclick=()=>{let f=$('picker').hidden;$('picker').hidden=!f;$('select').setAttribute('aria-expanded',String(f))};
document.addEventListener('click',e=>{if(!e.target.closest('#select,#picker'))closePicker()});document.addEventListener('keydown',e=>{if(e.key==='Escape'){closePicker();$('sidebar').classList.remove('mobile-aside')}});
$('theme').onclick=()=>document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';
$('openHistory').onclick=()=>$('sidebar').classList.toggle('mobile-aside');
$('new').onclick=()=>{if(busy)return;saveDraft();active=crypto.randomUUID();hold=null;status='';restoreDraft();render();$('sidebar').classList.remove('mobile-aside');$('input').focus()};
$('input').oninput=()=>{$('send').disabled=busy||!$('input').value.trim()||!state;$('input').style.height='auto';$('input').style.height=Math.min(150,$('input').scrollHeight)+'px'};
$('form').onsubmit=async e=>{e.preventDefault();let txt=$('input').value.trim();if(!txt||busy||!state)return;let request=hold&&hold.text===txt&&hold.threadId===active&&hold.character===selected?hold:{id:crypto.randomUUID(),threadId:active,character:selected,text:txt};hold=request;busy=true;status=find(request.character).name+'이 명식과 질문의 흐름을 살피고 있습니다…';$('input').value='';$('input').oninput();render();try{let result=await api('/turn',request);const index=threads.findIndex(t=>t.id===result.thread.id);if(index===-1)threads.unshift(result.thread);else threads[index]=result.thread;state.balance=result.balance;hold=null;status='';}catch(e){$('input').value=txt;status=e.message+' · 같은 메시지를 다시 보내면 중복 차감 없이 재시도합니다.';}finally{busy=false;render();$('input').oninput();$('input').focus()}};
$('input').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('form').requestSubmit()}};
$('profileButton').onclick=()=>{if(!busy)location.href='/my.html'};
let selectedPackage=null,topupRequestId=null;
$('topup').onclick=()=>{const policy=state?.creditPolicy;if(!policy)return;let p=$('creditProducts');p.replaceChildren();selectedPackage=policy.packages[0]?.credits;topupRequestId=crypto.randomUUID();for(const product of policy.packages){let row=el('button','credit-option');row.type='button';row.setAttribute('aria-pressed',String(product.credits===selectedPackage));let a=el('div');a.append(el('strong','',product.credits.toLocaleString('ko-KR')+'크레딧'),el('small','',Math.floor(product.credits/policy.answerCredits)+'회 대화'));row.append(a,el('span','amount',product.priceKrw.toLocaleString('ko-KR')+'원'));row.onclick=()=>{selectedPackage=product.credits;topupRequestId=crypto.randomUUID();for(const b of p.children)b.setAttribute('aria-pressed',String(b===row))};p.append(row)}$('creditFree').textContent='신규 가입자: 무료 '+policy.newUserFreeCredits+'크레딧 ('+(policy.newUserFreeCredits/policy.answerCredits)+'회)';$('creditDialog').showModal()};
$('creditClose').onclick=()=>$('creditDialog').close();
async function init(){owner=currentOwner();if(!owner){login();return}try{state=await api('/state');threads=state.threads;active=threads[0]?.id||active;restoreDraft();render()}catch(e){status=e.message;render()}}
window.addEventListener('storage',()=>{if(currentOwner()!==owner)login()});
window.addEventListener('pageshow',e=>{if(e.persisted&&currentOwner()!==owner)login()});
try{document.documentElement.dataset.theme=localStorage.getItem('myeongha.productTheme.v1')||((matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light')}catch{}
$('theme').onclick=()=>{const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=theme;try{localStorage.setItem('myeongha.productTheme.v1',theme)}catch{}};
render();init();

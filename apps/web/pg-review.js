import {getActiveBearer} from './product-auth.js';
const panel=document.getElementById('pg-review-panel');
const status=document.getElementById('pg-review-status');
const buttons=[...document.querySelectorAll('[data-review-product]')];
const login=document.getElementById('pg-review-login');
let bearer=null, busy=false, sdkLoad=null;
async function request(path,method='GET'){
 const result=await fetch(path,{method,headers:{'Authorization':'Bearer '+bearer.token,Accept:'application/json'},credentials:'same-origin',cache:'no-store',redirect:'error'});
 if(!result.ok)throw Error('review unavailable');
 const data=await result.json();
 if(data.ok!==true||data.mode!=='sandbox')throw Error('review unavailable');
 return data;
}
async function loadSdk(){
 if(window.PortOne?.requestPayment)return window.PortOne;
 if(!sdkLoad)sdkLoad=new Promise((resolve,reject)=>{
   const s=document.createElement('script');s.src='/owner-portone-sdk-v2.js';
   s.onload=()=>window.PortOne?.requestPayment?resolve(window.PortOne):reject(Error('SDK unavailable'));
   s.onerror=()=>reject(Error('SDK unavailable'));document.head.append(s);
 }).catch(e=>{sdkLoad=null;throw e});
 return sdkLoad;
}
async function prepare(){
 const explicit=new URLSearchParams(location.search).get('review')==='1';
 if(!explicit)return;
 try{
   bearer=await getActiveBearer();
   if(bearer?.kind!=='member')throw Error('login required');
   await request('/api/pg-review/access');
   panel.hidden=false;login.hidden=true;
   status.textContent=new URLSearchParams(location.search).has('returned')
      ?'결제창에서 돌아왔습니다. 이 심사 환경에서는 실제 청구 및 해설서 발급이 이루어지지 않습니다.'
      :'이지페이 테스트 결제입니다. 실제 청구나 해설서 발급은 이루어지지 않습니다.';
   for(const b of buttons)b.hidden=false;
 }catch{
   if(explicit){panel.hidden=false;login.hidden=false;status.textContent='등록된 심사 전용 회원으로 로그인한 뒤 이 페이지를 다시 열어주세요.';}
 }
}
for(const b of buttons)b.addEventListener('click',async()=>{
 if(busy||b.hidden||bearer?.kind!=='member')return;
 busy=true;for(const x of buttons)x.disabled=true;
 try{
   bearer=await getActiveBearer();
   if(bearer?.kind!=='member')throw Error('login required');
   const context=await request('/api/pg-review/checkout/'+encodeURIComponent(b.dataset.reviewProduct),'POST');
   const sdk=await loadSdk();
   status.textContent='이지페이 테스트 결제창을 열고 있습니다.';
   const outcome=await sdk.requestPayment(context.checkout);
   status.textContent=outcome?.code?'테스트 결제창이 닫혔거나 진행되지 않았습니다. 다시 열 수 있습니다.':'테스트 결제창이 종료되었습니다. 실제 청구 및 발급은 진행되지 않습니다.';
 }catch{
   status.textContent='테스트 결제창을 열지 못했습니다. 로그인 상태와 네트워크를 확인하고 다시 시도해 주세요.';
 }finally{busy=false;for(const x of buttons)x.disabled=false;}
});
prepare();

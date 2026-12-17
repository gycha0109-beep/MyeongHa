import assert from 'node:assert/strict';
import {constants,createCipheriv,publicEncrypt,randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {system,verifiedInput} from './engine-facts.mjs';
import {NO_MONTH_EVENT,validateDistinctRealityMonths} from '../../../dist/apps/api/src/saju-reality-editorial-timing-v2.js';

const model='z-ai/glm-5.3-flash';
async function main(){
 const key=process.env.MYEONGHA_P01_OPENROUTER_API_KEY, raw=process.env.MYEONGHA_P01_FIXTURE;
 if(!key||!raw){console.error('BLOCKED: isolated OpenRouter key and/or private fixture not configured. Zero model calls.');process.exitCode=2;return;}
 const out=join(process.env.RUNNER_TEMP??process.cwd(),'myeongha-p01-result.enc.json');
 // Exclusive marker prevents accidental doubling within the same run. CI also rejects reruns.
 writeFileSync(out+'.lock','one attempt\n',{flag:'wx',mode:0o600});
 const {engineCommit,input}=await verifiedInput(JSON.parse(raw),process.env.P01_ENGINE_ROOT??'saju');
 assert(input.domains.every(d=>d.months.length===12));
 const body={model,messages:[{role:'system',content:system},{role:'user',content:JSON.stringify(input)}],temperature:0.4,max_tokens:3500,stream:false,response_format:{type:'json_object'},reasoning:{enabled:false},provider:{allow_fallbacks:false,require_parameters:true,data_collection:'deny',zdr:true,max_price:{prompt:0.25,completion:0.75}}};
 const wire=await (async()=>{
   const res=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(90000)});
   if(!res.ok){console.error('Provider HTTP '+res.status+'; no retry.');return null;}
   return res.json();
 })();
 if(!wire){process.exitCode=3;return;}
 let result=null, validation='pass';
 try {
  assert.equal(wire.model,model);
  result=JSON.parse(wire.choices?.[0]?.message?.content??'');
  assert(result.months.length===12&&result.months.every((m,i)=>m.month===i+1&&typeof m.text==='string'&&m.text.trim()));
  const titles=Array.from({length:12},(_,i)=>'2027년 '+(i+1)+'월');
  assert(validateDistinctRealityMonths(result.months.map(m=>titles[m.month-1]+': '+m.text),titles));
  assert(result.months.every((m,i)=>input.domains.some(d=>d.months[i].facts.length)||m.text.trim()===NO_MONTH_EVENT));
  assert(typeof result.investment==='string'&&result.investment.trim()&&typeof result.romance==='string'&&result.romance.trim());
 }catch{validation='failed';}
 const pub=readFileSync(new URL('./result-key.pub.pem',import.meta.url),'utf8');
 const k=randomBytes(32),iv=randomBytes(12);
 const c=createCipheriv('aes-256-gcm',k,iv);
 const serialized=JSON.stringify({model:wire.model,requestId:wire.id,usage:wire.usage,engineCommit,input,result,rawModelText:wire.choices?.[0]?.message?.content,validation});
 const ciphertext=Buffer.concat([c.update(serialized,'utf8'),c.final()]);
 const wrapped=publicEncrypt({key:pub,padding:constants.RSA_PKCS1_OAEP_PADDING,oaepHash:'sha256'},k);
 writeFileSync(out,JSON.stringify({wrapped:wrapped.toString('base64'),iv:iv.toString('base64'),tag:c.getAuthTag().toString('base64'),ciphertext:ciphertext.toString('base64')})+'\n',{flag:'wx',mode:0o600});
 console.log('One real response. Structural validation: '+validation+'. Output encrypted.');
 if(validation!=='pass')process.exitCode=4;
}
main().catch(()=>{console.error('One-shot failed before completion; check fixture, engine build and connection. Do not auto-retry.');process.exitCode=1;});

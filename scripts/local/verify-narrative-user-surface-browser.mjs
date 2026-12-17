import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync,statSync} from 'node:fs';
import {resolve,extname,join,sep} from 'node:path';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import {buildSajuNarrativeCatalogResponseV1} from '../../dist/apps/api/src/saju-narrative-catalog-http-v1.js';
import {NARRATIVE_SECTIONS} from '../../dist/packages/api-client/src/saju-narrative-surface.js';
import assert from 'node:assert/strict';
const root=resolve('public'),dir=resolve('docs/operations/evidence/narrative-user-surface-20261202/web');
mkdirSync(dir,{recursive:true});
const temp=mkdtempSync(join(tmpdir(),'myeongha-narrative-ui-'));
const id='11111111-1111-4111-8111-111111111111',job='22222222-2222-4222-8222-222222222222',chapter='wealth.acquire';
const owner='fixture.owner.member',other='fixture.other.member';
const catalog=buildSajuNarrativeCatalogResponseV1();
const calls=[];let stage='empty',browser;
const row=(chapterId=null,status='ready')=>({readingId:id,specialtyId:'wealth',chapterId,jobId:status==='purchased'?null:job,status,purchasedAt:'2026-12-02T00:00:00.000Z'});
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.json':'application/json'};
const json=(res,code,data)=>{res.writeHead(code,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(code===200?{ok:true,data}:{ok:false,error:{code:'FIXTURE_DENIED',message:'Local fixture request denied'}}))};
const server=createServer((req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1');const route=u.searchParams.get('__myeongha_narrative_route');const auth=req.headers.authorization;
 if(u.pathname.startsWith('/api/')){
  calls.push({method:req.method,route:route??u.pathname,owner:auth==='Bearer '+owner?'owner':auth==='Bearer '+other?'other':'none'});
  if(req.method!=='GET')return json(res,403,null);
  if(route==='catalog')return json(res,200,catalog);
  if(route==='library'&&[owner,other].some(x=>auth==='Bearer '+x)){
   const items=auth!=='Bearer '+owner||stage==='empty'||stage==='revoked'?[]:stage==='purchased'?[row(null,'purchased')]:stage==='generating'?[row(null,'generating')]:stage==='ready'?[row()]:[row(),row(chapter)];
   return json(res,200,{items});
  }
  if(u.pathname==='/api/me/birth-profile'&&auth==='Bearer '+owner)return json(res,200,{birthProfile:null});
  if(route==='reader'&&auth==='Bearer '+owner&&['ready','chapter'].includes(stage)&&u.searchParams.get('readingId')===id&&u.searchParams.get('specialtyId')==='wealth'){
   const target=u.searchParams.get('target');const ch=u.searchParams.get('chapterId');
   if(target==='base'&&ch===null||target==='chapter'&&ch===chapter&&stage==='chapter'){
    // UI protocol fixture only: mimics the official response SHAPE, not an issued artifact.
    // No production credentials, DB, signature, engine or provider are accessed.
    return json(res,200,{artifact:{artifactId:job,readingId:id,authority:'official_signed',target:target==='base'?{kind:'base'}:{kind:'chapter',chapterId:chapter},editionRef:'saju-specialty-wealth-base-v1'+(ch?':chapter:'+ch:'')},sections:(ch?[ch]:NARRATIVE_SECTIONS.map(s=>s[0])).map(k=>({chapterId:k,paragraphs:['[UI TEST FIXTURE] This sample paragraph demonstrates long-form layout. It is not a personal reading, a verified engine judgment or an issued report.','[UI TEST FIXTURE] Conditions and limitations are shown as part of the stored text. No AI was called.']}))});
   }
  }
  return json(res,auth?404:401,null);
 }
 let file=resolve(root,'.'+decodeURIComponent(u.pathname));
 if(!file.startsWith(root+sep)||!existsSync(file)||!statSync(file).isFile()){res.writeHead(404);return res.end()}
 let body=readFileSync(file);
 if(extname(file)==='.html')body=Buffer.from(body.toString('utf8').replace('</body>','<div style="position:fixed;bottom:0;left:0;z-index:99999;background:#202020;color:white;padding:7px 12px;font:12px sans-serif">ISOLATED UI CONTRACT FIXTURE - NOT AN ISSUED READING</div></body>'));
 res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream','cache-control':'no-store'});res.end(body);
});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(fn,desc,ms=15000)=>{const end=Date.now()+ms;while(Date.now()<end){try{const x=await fn();if(x)return x}catch{}await sleep(150)}throw Error('timeout '+desc)};
let ws,seq=0;const pending=new Map();
const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
const evaluate=async(expression)=>{const v=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(v.exceptionDetails)throw Error(JSON.stringify(v.exceptionDetails));return v.result.value};
const wait=async(expression)=>until(()=>evaluate(expression),expression);
const shots=[];
async function shot(name,full=true){const m=await cdp('Page.getLayoutMetrics');const clip=full?{x:0,y:0,width:m.cssContentSize.width,height:Math.min(m.cssContentSize.height,12000),scale:1}:undefined;const out=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:full,...(clip?{clip}:{})});const file=join(dir,name+'.png');writeFileSync(file,Buffer.from(out.data,'base64'));shots.push(file);console.log('CAPTURE',name)}
async function nav(path,expr){await cdp('Page.navigate',{url:origin+'/'+path});await wait(expr);await sleep(350)}
const sel='document.querySelector(".product-page main")';
let origin;
try{
 server.listen(0,'127.0.0.1');await once(server,'listening');origin='http://127.0.0.1:'+server.address().port;
 const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
 browser=spawn(chrome,['--headless=new','--disable-gpu','--disable-background-networking','--disable-sync','--no-first-run','--no-default-browser-check','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:'ignore'});
 const port=await until(()=>{const f=join(temp,'DevToolsActivePort');return existsSync(f)?readFileSync(f,'utf8').split(/\r?\n/)[0]:null},'Chrome CDP');
 const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await once(ws,'open');ws.addEventListener('message',e=>{const m=JSON.parse(e.data);const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}});
 await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Network.enable');
 await cdp('Network.setBlockedURLs',{urls:['https://*','http://*']}).catch(()=>{}); // replaced below with explicit external host blocking via Chrome resolver; local requests must remain allowed.
 await cdp('Network.setBlockedURLs',{urls:['https://*']});
 await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await nav('hall.html',sel+' && document.querySelector(".mhx-hero")!==null');
 await wait('Array.from(document.querySelectorAll(".mhx-character img")).length===3 && Array.from(document.querySelectorAll(".mhx-character img")).every(i=>i.complete&&i.naturalWidth>0)');
 await shot('01-home-nine-specialists');console.log('NINE_PORTRAITS_OK');
 const session=(token,user)=>JSON.stringify({accessToken:token,expiresAt:'2099-01-01T00:00:00Z',user:{id:user,email:null}});
 await evaluate('localStorage.setItem("myeongha.memberSession.v1",'+JSON.stringify(session(owner,id))+')');
 await nav('reading.html?view=detail&specialty=wealth',sel+' && document.querySelectorAll("#saju-product-detail ol li").length===7 && document.querySelectorAll("#saju-product-detail li").length>0');
 await wait('document.querySelector("button:disabled")!==null');await shot('02-product-detail-and-chapters');
 stage='purchased';await nav('reading.html?view=detail&specialty=wealth',sel+' && document.querySelectorAll("button:disabled").length>=2');await shot('03-purchase-status');
 stage='generating';await nav('records.html?view=library',sel+' && document.querySelectorAll(".records-reading-card h3").length===1');await shot('04-generation-status');
 stage='chapter';await nav('records.html?view=library',sel+' && document.querySelectorAll(".records-reading-card h3").length===2');await shot('05-owned-library');
 await nav('reading-detail.html?view=reader&specialty=wealth&reading='+id,sel+' && document.querySelectorAll(".official-report-view .official-report-section").length===7');
 await shot('06-base-reader');await evaluate('document.querySelector(".official-report-view nav a").click()');await wait('location.hash==="#narrative-section-0"');
 await nav('reading-detail.html?view=reader&specialty=wealth&reading='+id+'&chapter='+chapter,sel+' && document.querySelectorAll(".official-report-view .official-report-section").length===1');await shot('07-chapter-reader');
 await nav('reading-detail.html?view=reader&specialty=wealth&reading='+id+'&chapter=wealth.accumulate',sel+' && document.querySelector("[role=alert]")!==null');assert.equal(await evaluate('document.querySelector(".official-report-view")===null'),true);await shot('08-unowned-chapter-blocked');
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await nav('hall.html',sel+' && document.querySelector(".mhx-hero")!==null');await shot('09-responsive-web-home');
 await nav('reading-detail.html?view=reader&specialty=wealth&reading='+id,sel+' && document.querySelectorAll(".official-report-view .official-report-section").length===7');await shot('10-responsive-web-reader');
 await evaluate('localStorage.setItem("myeongha.memberSession.v1",'+JSON.stringify(session(other,'33333333-3333-4333-8333-333333333333'))+');window.dispatchEvent(new Event("myeongha:auth-changed"));true');
 await wait('document.querySelector(".official-report-view")===null && document.querySelector("[role=alert]")!==null');console.log('OWNER_SWITCH_OK');
 await evaluate('localStorage.setItem("myeongha.memberSession.v1",'+JSON.stringify(session(owner,id))+')');stage='revoked';
 await nav('reading-detail.html?view=reader&specialty=wealth&reading='+id,sel+' && document.querySelector("[role=alert]")!==null');assert.equal(await evaluate('document.querySelector(".official-report-view")===null'),true);console.log('REVOKED_READER_OK');
 assert.equal(calls.filter(c=>c.method!=='GET').length,0);console.log('NO_GENERATION_OR_PAYMENT_POST');
 console.log('WEB_BROWSER_FIXTURE_PASS',shots.length);
}finally{
 if(ws)ws.close();if(browser){browser.kill();await sleep(500)}server.close();try{rmSync(temp,{recursive:true,force:true})}catch{}
 writeFileSync(join(dir,'browser-result.json'),JSON.stringify({stage,shots,calls},null,2));
}

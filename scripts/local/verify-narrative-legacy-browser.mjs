import {spawn,spawnSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import assert from 'node:assert/strict';
if(process.env.MYEONGHA_LOCAL_NARRATIVE_REHEARSAL!=='explicit-local-only'||process.env.MYEONGHA_LEGACY_UI_FIXTURE!=='explicit-local-only')throw Error('LOCAL_ONLY');
const securityOnly=process.env.MYEONGHA_CLOSURE_SECURITY_ONLY==='1';
const dir=resolve('docs/operations/evidence/saju-expert-v11-user-integration-final-closure-20261204/'+(securityOnly?'legacy-security-locale':'legacy-matrix')),temp=mkdtempSync(join(tmpdir(),'myeongha-live-ui-'));
mkdirSync(dir,{recursive:true});const steps=[],shots=[];const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const mark=(name,detail)=>{steps.push({name,detail});console.log('UI_DB_PASS',name,detail??'');writeFileSync(join(dir,'legacy-ui-checkpoints.json'),JSON.stringify({steps,shots},null,2))};
const until=async(fn,desc,ms=40000)=>{const end=Date.now()+ms;let last;while(Date.now()<end){try{const x=await fn();if(x)return x}catch(e){last=e.message}await sleep(250)}throw Error('timeout '+desc+' '+(last??''))};
const vite=spawn(process.execPath,['node_modules/vite/bin/vite.js','--config','apps/web/vite.config.ts','--mode','narrative-rehearsal','--port','4173','--strictPort'],{env:process.env,stdio:['ignore','pipe','pipe']});
vite.stdout.on('data',d=>process.stdout.write(d));vite.stderr.on('data',d=>process.stderr.write(d));
const origin='http://127.0.0.1:4173';
let browser,ws,seq=0,metro,ownerBearer;
const pending=new Map();
const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
const evaluate=async(expression)=>{const v=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(v.exceptionDetails)throw Error(JSON.stringify(v.exceptionDetails));return v.result.value};
const wait=async(expression,ms)=>until(()=>evaluate(expression),expression,ms);
async function shot(name){const m=await cdp('Page.getLayoutMetrics');const result=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width:m.cssContentSize.width,height:Math.min(m.cssContentSize.height,9000),scale:1}});const file=name+'.png';writeFileSync(join(dir,file),Buffer.from(result.data,'base64'));shots.push(file)}
async function nav(path,expr){const expected=origin+'/'+path;await cdp('Page.navigate',{url:expected});await wait('location.href.split("#")[0]==='+JSON.stringify(expected)+' && document.readyState!=="loading" && ('+expr+')')}
async function click(selector){await wait('document.querySelector('+JSON.stringify(selector)+')&&!document.querySelector('+JSON.stringify(selector)+').disabled');await evaluate('document.querySelector('+JSON.stringify(selector)+').click();true')}
async function api(path,method='GET',body){const res=await fetch('http://127.0.0.1:4179'+path,{method,headers:{authorization:'Bearer '+ownerBearer,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:res.status,body:await res.json()}}
const scope='.narrative-shell',route='/api/me?__myeongha_narrative_route=';
async function login(email){await nav('auth.html?next=hall.html','document.querySelector("#auth-email")!==null');await evaluate('document.querySelector("#auth-email").value='+JSON.stringify(email)+';document.querySelector("#auth-password").value='+JSON.stringify(process.env.MYEONGHA_REHEARSAL_PASSWORD)+';document.querySelector("#auth-submit").click();true');await wait('location.pathname.endsWith("/hall.html") && document.querySelector(".narrative-shell")!==null',60000)}
const readerPath=(specialty,reading,chapter)=>'narrative.html?view=reader&specialty='+specialty+'&reading='+reading+(chapter?'&chapter='+chapter:'');
const nativeDir=join(dir,'native');mkdirSync(nativeDir,{recursive:true});
const adb=join(process.env.LOCALAPPDATA??'','Android','Sdk','platform-tools','adb.exe');
function adbCall(args,timeout=10000){return spawnSync(adb,args,{encoding:'utf8',timeout,windowsHide:true})}
function recoverAdb(){const probe=adbCall(['devices'],3000);if(probe.status===0){if(/emulator-5554\s+device/.test(probe.stdout))return;throw Error('ADB emulator not online: '+probe.stdout)}if(process.platform!=='win32')throw Error('ADB recovery requires Windows isolated emulator');const reset=spawnSync('powershell.exe',['-NoProfile','-Command',"$p=Get-NetTCPConnection -LocalPort 5037 -State Listen -ErrorAction SilentlyContinue; if($p){$w=Get-CimInstance Win32_Process -Filter ('ProcessId='+$p.OwningProcess); if($w.Name -eq 'adb.exe' -and $w.CommandLine -match 'fork-server server'){Stop-Process -Id $w.ProcessId -Force}else{exit 2}}"],{encoding:'utf8',timeout:12000,windowsHide:true});if(reset.status!==0)throw Error('ADB server reset blocked');assert.equal(adbCall(['start-server']).status,0);const devices=adbCall(['devices']);assert.equal(devices.status,0);assert.match(devices.stdout,/emulator-5554\s+device/);assert.equal(adbCall(['-s','emulator-5554','reverse','tcp:18765','tcp:18765']).status,0);console.log('ADB_RECOVERED',new Date().toISOString())}
function a(...args){let r=adbCall(['-s','emulator-5554',...args],15000);if(r.status!==0&&(r.error?.code==='ETIMEDOUT'||/offline|closed|no devices/i.test(r.stderr??''))){console.log('ADB_TRANSPORT_FAILURE',args.slice(0,2).join(' '),r.error?.code??r.stderr);recoverAdb();if(args[0]==='shell'&&['getprop','pidof','cat','uiautomator','pm'].includes(args[1])||args[0]==='reverse')r=adbCall(['-s','emulator-5554',...args],15000);else throw Error('ADB recovered; action outcome uncertain: '+args.slice(0,2).join(' '))}if(r.status!==0)throw Error('adb '+args.slice(0,2).join(' ')+' '+(r.error?.code??r.stderr));return r.stdout}
function dump(){a('shell','uiautomator','dump','/sdcard/myeongha-live-ui.xml');return a('shell','cat','/sdcard/myeongha-live-ui.xml')}
const nodes=x=>[...x.matchAll(/<node\b[^>]*>/g)].map(m=>m[0]);
const label=n=>n.match(/(?:text|content-desc)="([^"]+)"/)?.[1]??'';
function tap(n){const b=n.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);if(!b)throw Error('no bounds');a('shell','input','tap',String(Math.round((+b[1]+ +b[3])/2)),String(Math.round((+b[2]+ +b[4])/2)))}
function swipe(direction='down'){const [from,to]=direction==='down'?['1850','750']:['750','1850'];a('shell','input','swipe','540',from,'540',to,'350')}
const visible=(x,text)=>nodes(x).find(n=>n.includes('text="'+text+'"')||n.includes('content-desc="'+text+'"'));
async function screen(text,ms=40000){let attempts=0;return until(()=>{const x=dump();if(x.includes(text))return x;if(++attempts%3===0&&attempts<24)swipe(attempts<12?'down':'up');return null},'native '+text,ms)}
async function openNativeReader(id){
 await sleep(1800);
 for(let attempt=0;attempt<3;attempt++){
  if(dump().includes('narrative-reader-content'))return;
  await press(id,8);await sleep(1800);
  try{await screen('narrative-reader-content',18000);return}catch(e){console.log('NATIVE_READER_RETRY',id,attempt+1)}
 }
 throw Error('native Reader navigation failed '+id);
}
async function press(text,scroll=5){for(const direction of ['down','up'])for(let i=0;i<=scroll;i++){const x=dump(),n=nodes(x).find(n=>n.includes('resource-id="'+text+'"'))??visible(x,text);if(n&&!n.includes('enabled="false"')){tap(n);await sleep(600);return}if(i<scroll){swipe(direction);await sleep(400)}}throw Error('native control '+text)}
function nativeShot(name,matchedXml){const r=spawnSync(adb,['-s','emulator-5554','exec-out','screencap','-p']);assert.equal(r.status,0);assert.equal(r.stdout[0],137);writeFileSync(join(nativeDir,name+'.png'),r.stdout);shots.push('native/'+name+'.png');try{writeFileSync(join(nativeDir,name+'.xml'),matchedXml??dump())}catch(e){console.log('NATIVE_XML_CAPTURE_FAILED',e.message)}}
function deep(path){a('shell','am','start','-W','-a','android.intent.action.VIEW','-d',"'exp://127.0.0.1:18765/--/"+path+"'",'host.exp.exponent')}
function appPid(){const r=adbCall(['-s','emulator-5554','shell','pidof','host.exp.exponent']);if(r.error)throw r.error;return (r.stdout??'').trim()}
async function restart(path){const before=appPid();assert.ok(before,'app must be running');a('shell','am','force-stop','host.exp.exponent');await until(()=>!appPid(),'app process stopped',12000);deep(path);const after=await until(()=>appPid(),'app process restarted',30000);assert.notEqual(after,before);console.log('NATIVE_PROCESS_RESTART',before,after);await sleep(2200);deep(path);await sleep(1000);return {before,after}}
async function nativeStart(){
 await until(()=>a('shell','getprop','sys.boot_completed').trim()==='1','Android boot',60000);
 const pkgs=a('shell','pm','list','packages','host.exp.exponent');if(!pkgs.includes('host.exp.exponent')){const apk=join(tmpdir(),'Expo-Go-57.0.9-myeongha-ui-test.apk');if(!existsSync(apk))throw Error('Expo Go missing');a('install',apk)}
 // Emulator created by this rehearsal; only its disposable Expo Go app data is cleared.
 a('shell','pm','clear','host.exp.exponent');a('reverse','tcp:18765','tcp:18765');
 metro=spawn(process.execPath,[resolve('node_modules/expo/bin/cli'),'start','--offline','--port','18765'],{cwd:resolve('apps/mobile'),env:{...Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^VITEST|^JEST_WORKER_ID$|^NODE_ENV$/.test(k))),NODE_ENV:'development',CI:'1',EXPO_OFFLINE:'1',EXPO_NO_TELEMETRY:'1',EXPO_PUBLIC_MYEONGHA_API_ORIGIN:'http://10.0.2.2:4179',MYEONGHA_LOCAL_NATIVE_UI_SMOKE:'1'},stdio:['ignore','pipe','pipe']});
 metro.stdout.on('data',d=>process.stdout.write(d));metro.stderr.on('data',d=>process.stderr.write(d));
 await until(async()=>{const r=await fetch('http://127.0.0.1:18765/status');return(await r.text()).includes('packager-status:running')},'Metro',60000);
 deep('narrative');
 let x=await until(()=>{const x=dump();return x.includes('Continue')||x.includes('SPECIALIST READINGS')?x:null},'native launch',100000);
 if(x.includes('Continue')){tap(visible(x,'Continue'));await sleep(600);a('shell','input','keyevent','4')}
 await screen('ISOLATED REHEARSAL',90000);nativeShot('01-catalog');
 deep('my');await sleep(1000);
 await press('member-email',6);
 a('shell','input','text',process.env.MYEONGHA_REHEARSAL_EMAIL);
 a('shell','input','keyevent','4');await sleep(600);
 await press('member-password',3);
 a('shell','input','text',process.env.MYEONGHA_REHEARSAL_PASSWORD);
 a('shell','input','keyevent','4');await sleep(600);
 await press('member-sign-in',3);
 console.log('NATIVE_LOGIN_SUBMITTED');
 await sleep(1000);
 deep('my');await screen('member-sign-out',45000);mark('native-member-login-submitted');
}
try{
 await until(async()=>{const r=await fetch(origin+'/hall.html');return r.ok},'Vite',60000);
 browser=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--disable-background-networking','--disable-sync','--no-first-run','--no-default-browser-check','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:'ignore'});
 const port=await until(()=>{const f=join(temp,'DevToolsActivePort');return existsSync(f)?readFileSync(f,'utf8').split(/\r?\n/)[0]:null},'Chrome');
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await once(ws,'open');ws.addEventListener('message',e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}});
 await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Network.enable');await cdp('Network.setBlockedURLs',{urls:['https://*']});await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});

 await login(process.env.MYEONGHA_REHEARSAL_EMAIL);
 ownerBearer=await evaluate('JSON.parse(localStorage.getItem("myeongha.memberSession.v1")).accessToken');
 assert.ok(ownerBearer);
 const orders=(await api('/__narrative_rehearsal/legacy-orders')).body.data;assert.equal(orders.length,14);
 const failures=[];const manifests=[];
 for(const order of orders){
  if(securityOnly&&!["wealth","career"].includes(order.offer))continue;
  try{
   const manifest=await api('/api/readings?purchaseIntentId='+order.purchaseIntentId);
   assert.equal(manifest.status,200,JSON.stringify(manifest.body));
   const readings=manifest.body.data.readings;assert.ok(readings.length>0);assert.ok(readings.every(r=>r.state==='ready'));
   for(const r of readings){
    const detail=await api('/api/readings?readingId='+r.readingId);assert.equal(detail.status,200,JSON.stringify(detail.body));console.log('LEGACY_TIMESTAMP_FORMAT',detail.body.data.completedAt);
    const path='reading-detail.html?'+new URLSearchParams({from:'records',readingId:r.readingId,readingSessionId:r.readingSessionId,sajuDomain:r.sajuDomain});
    await nav(path,'document.querySelector("[data-official-report]:not([hidden])")!==null');
    const visible=await evaluate('document.querySelector("[data-official-report]:not([hidden])").innerText');
    assert.ok(visible.includes('LEGACY TEST ONLY '+order.offer+' / '+r.component),visible.slice(0,300));
    await shot('legacy-'+order.offer+'-'+r.component);mark('legacy-component-rendered',{offer:order.offer,component:r.component});
   }
   mark('legacy-offer-rendered',{offer:order.offer,components:readings.length});manifests.push({offer:order.offer,readings});if(process.env.MYEONGHA_CLOSURE_DIAG==='1')break;
  }catch(e){failures.push({offer:order.offer,error:e.message});console.error('LEGACY_UI_FAILED',order.offer,e.message);try{await shot('failure-'+order.offer)}catch{}}
 }

 try{
  await nativeStart();
  for(const {offer,readings} of manifests){
   let count=0;
   for(const r of readings){
    const marker='LEGACY TEST ONLY '+offer+' / '+r.component;
    const file='legacy-'+offer+'-'+r.component;
    try{
     deep('reading/'+r.readingId);await sleep(2000);
     let x;
     try{x=await screen(marker,60000)}catch(e){x=dump();if(!x.includes(marker))throw e}
     assert.ok(x.includes(marker));nativeShot(file,x);mark('native-legacy-component-rendered',{offer,component:r.component});count++;
    }catch(e){failures.push({platform:'android',offer,component:r.component,error:e.message});console.error('LEGACY_NATIVE_FAILED',offer,r.component,e.message);try{nativeShot('failure-'+offer+'-'+r.component)}catch{}}
    writeFileSync(join(dir,'legacy-ui-progress.json'),JSON.stringify({steps,shots,failures},null,2));
   }
   if(count===readings.length)mark('native-legacy-offer-rendered',{offer,components:count});
  }
  try{
   const history=await api('/api/readings?pageSize=20');assert.equal(history.status,200);
   const first=history.body.data.readings.find(r=>manifests.some(m=>m.readings.some(x=>x.readingId===r.readingId)));assert.ok(first);
   deep('records?tab=readings');await press('legacy-reading-'+first.readingId,12);await screen('official-reading-ready',60000);nativeShot('legacy-history-open');mark('native-legacy-history-list-to-reader');
  }catch(e){failures.push({platform:'android',stage:'history',error:e.message});console.error('NATIVE_HISTORY_FAILED',e.message)}
  const representative=manifests.find(x=>x.offer==='wealth')?.readings[0];
  if(representative){
   deep('reading/'+representative.readingId);await screen('LEGACY TEST ONLY wealth / wealth');nativeShot('legacy-wealth-reopen');mark('native-legacy-reopen');
   await restart('reading/'+representative.readingId);await screen('LEGACY TEST ONLY wealth / wealth',60000);nativeShot('legacy-wealth-restart');mark('native-legacy-restart');
   for(const locale of ['ko-KR','en-US','ja-JP','zh-TW','zh-CN']){
    try{deep('my');await sleep(1000);const id='ui-locale-'+locale;
     let selected=false;for(let attempt=0;attempt<3&&!selected;attempt++){await press(id,20);try{await until(()=>nodes(dump()).find(n=>n.includes('resource-id="'+id+'"')&&(n.includes('selected="true"')||n.includes('checked="true"'))),'locale selected '+locale,12000);selected=true}catch(e){console.log('LEGACY_LOCALE_RETRY',locale,e.message)}}
     assert.ok(selected,'locale selection '+locale);await sleep(1200);deep('reading/'+representative.readingId);
     const x=await screen('LEGACY TEST ONLY wealth / wealth',60000);nativeShot('legacy-locale-'+locale,x);mark('native-legacy-locale-'+locale)}
    catch(e){failures.push({platform:'android',stage:'locale-'+locale,error:e.message})}
   }
   deep('my');await press('ui-locale-ko-KR',20);
   deep('reading/'+representative.readingId);await screen('LEGACY TEST ONLY wealth / wealth',60000);
   assert.equal((await api('/__narrative_rehearsal/cancel-base','POST',{})).status,200);
   assert.equal((await api('/api/readings?readingId='+representative.readingId)).status,404);
   await restart('reading/'+representative.readingId);const revoked=await screen('official-reading-error',60000);
   assert.ok(!revoked.includes('LEGACY TEST ONLY wealth / wealth'));nativeShot('legacy-refund-denied',revoked);mark('native-legacy-refund-denied');
   deep('my');await press('member-sign-out',12);await press('member-email',12);a('shell','input','text',process.env.MYEONGHA_REHEARSAL_OTHER_EMAIL);a('shell','input','keyevent','4');await press('member-password',6);a('shell','input','text',process.env.MYEONGHA_REHEARSAL_PASSWORD);a('shell','input','keyevent','4');await press('member-sign-in',6);await sleep(2500);
   const otherTarget=manifests.find(x=>x.offer==='career').readings[0];assert.equal((await api('/api/readings?readingId='+otherTarget.readingId)).status,200);deep('reading/'+otherTarget.readingId);const denied=await screen('official-reading-error',60000);assert.ok(!denied.includes('LEGACY TEST ONLY career / career'));nativeShot('legacy-other-account-denied');mark('native-legacy-other-denied');
  }
 }catch(e){failures.push({platform:'android',error:e.message});console.error('LEGACY_NATIVE_INIT_FAILED',e.message)}
 writeFileSync(join(dir,'legacy-ui-result.json'),JSON.stringify({steps,shots,failures},null,2));
 assert.equal(failures.length,0,JSON.stringify(failures));
}catch(e){console.error('LEGACY_RUN_FAILED',e.message);throw e}finally{if(ws)ws.close();if(browser)browser.kill();vite.kill();if(metro)metro.kill();try{rmSync(temp,{recursive:true,force:true})}catch{}}

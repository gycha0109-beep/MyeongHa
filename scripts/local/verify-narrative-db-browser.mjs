import {spawn,spawnSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import assert from 'node:assert/strict';
if(process.env.MYEONGHA_LOCAL_NARRATIVE_REHEARSAL!=='explicit-local-only')throw Error('LOCAL_ONLY');
const dir=resolve('docs/operations/evidence/narrative-user-e2e-20261202'),temp=mkdtempSync(join(tmpdir(),'myeongha-live-ui-'));
mkdirSync(dir,{recursive:true});const steps=[],shots=[];const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const mark=(name,detail)=>{steps.push({name,detail});console.log('UI_DB_PASS',name,detail??'')};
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
async function nav(path,expr){await cdp('Page.navigate',{url:origin+'/'+path});await wait(expr)}
async function click(selector){await wait('document.querySelector('+JSON.stringify(selector)+')&&!document.querySelector('+JSON.stringify(selector)+').disabled');await evaluate('document.querySelector('+JSON.stringify(selector)+').click();true')}
async function api(path,method='GET',body){const res=await fetch('http://127.0.0.1:4179'+path,{method,headers:{authorization:'Bearer '+ownerBearer,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:res.status,body:await res.json()}}
const scope='.product-page main',route='/api/me?__myeongha_narrative_route=';
async function login(email){await nav('auth.html?next=hall.html','document.querySelector("#auth-email")!==null');await evaluate('document.querySelector("#auth-email").value='+JSON.stringify(email)+';document.querySelector("#auth-password").value='+JSON.stringify(process.env.MYEONGHA_REHEARSAL_PASSWORD)+';document.querySelector("#auth-submit").click();true');await wait('location.pathname.endsWith("/hall.html") && document.querySelector("main")!==null',60000)}
const readerPath=(specialty,reading,chapter)=>'reading-detail.html?view=reader&specialty='+specialty+'&reading='+reading+(chapter?'&chapter='+chapter:'');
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
function nativeShot(name){const x=dump(),r=spawnSync(adb,['-s','emulator-5554','exec-out','screencap','-p']);assert.equal(r.status,0);assert.equal(r.stdout[0],137);writeFileSync(join(nativeDir,name+'.png'),r.stdout);writeFileSync(join(nativeDir,name+'.xml'),x);shots.push('native/'+name+'.png')}
function deep(path){a('shell','am','start','-W','-a','android.intent.action.VIEW','-d',"'exp://127.0.0.1:18765/--/"+path+"'",'host.exp.exponent')}
function appPid(){const r=adbCall(['-s','emulator-5554','shell','pidof','host.exp.exponent']);if(r.error)throw r.error;return (r.stdout??'').trim()}
async function restart(path){const before=appPid();assert.ok(before,'app must be running');a('shell','am','force-stop','host.exp.exponent');await until(()=>!appPid(),'app process stopped',12000);deep(path);const after=await until(()=>appPid(),'app process restarted',30000);assert.notEqual(after,before);console.log('NATIVE_PROCESS_RESTART',before,after);return {before,after}}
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
 await screen('ISOLATED REHEARSAL',60000);nativeShot('01-catalog');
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
 deep('narrative?view=library');await screen('\uc5f4\ub78c \uac00\ub2a5',40000);nativeShot('02-authenticated-library');mark('native-member-login');mark('native-authenticated-library');
}
try{
 await until(async()=>{const r=await fetch(origin+'/hall.html');return r.ok},'Vite',60000);
 browser=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--disable-background-networking','--disable-sync','--no-first-run','--no-default-browser-check','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:'ignore'});
 const port=await until(()=>{const f=join(temp,'DevToolsActivePort');return existsSync(f)?readFileSync(f,'utf8').split(/\r?\n/)[0]:null},'Chrome');
 const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await once(ws,'open');ws.addEventListener('message',e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}});
 await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Network.enable');await cdp('Network.setBlockedURLs',{urls:['https://*']});await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
 await login(process.env.MYEONGHA_REHEARSAL_EMAIL);mark('web-login');
 ownerBearer=await evaluate('JSON.parse(localStorage.getItem("myeongha.memberSession.v1")).accessToken');
 const catalog=await api(route+'catalog');assert.equal(catalog.body.data.release.salesEnabled,false);assert.equal(catalog.body.data.release.officialIssuanceEnabled,false);
 const birthResponse=await api('/api/me/birth-profile');console.log('UI_DB_BIRTH',birthResponse.status,Boolean(birthResponse.body?.data?.birthProfile));
 await nav('reading.html?view=detail&specialty=wealth','document.querySelector("main")!==null');await sleep(1500);console.log('UI_DB_DETAIL',await evaluate('document.querySelector(".product-page main").innerText.slice(0,1500)'));await wait('document.querySelector("[data-testid=rehearsal-buy-base]")!==null');await shot('01-web-authenticated-birth');
 await click('[data-testid=rehearsal-buy-base]');await wait('document.querySelector(".records-reading-card h3")!==null');await shot('02-web-purchased');mark('web-verified-purchase');
 let library=(await api(route+'library')).body.data.items;assert.equal(library.length,1);const reading=library[0].readingId;
 await click('[data-testid=saju-generate]:not(:disabled)');await wait('document.querySelector(".narrative-card a.narrative-action")!==null',45000);await shot('03-web-generation-ready');
 await click('.narrative-card a.narrative-action');await wait('document.querySelectorAll(".official-report-view .official-report-section").length===7');await shot('04-web-base-reader');mark('web-encrypted-base-reader');
 let audit=(await api('/__narrative_rehearsal/audit')).body.data;assert.equal(audit.artifacts,1);assert.equal(audit.encrypted,1);assert.equal(audit.plaintext,0);assert.equal(audit.dispatches,1);
 await cdp('Page.reload');await wait('document.querySelectorAll(".official-report-view .official-report-section").length===7');assert.equal((await api('/__narrative_rehearsal/audit')).body.data.dispatches,1);mark('web-reopen-no-ai');
 let nativeError=null;
 try{
  await nativeStart();
  await press('narrative-read-wealth-base',8);await screen('목차');nativeShot('03-cross-platform-base-reader');mark('native-cross-read-base');
  await press('narrative-rehearsal-buy-wealth.acquire',16);
  await press('narrative-chapter-wealth.acquire',16);
  await press('narrative-generate-wealth-wealth.acquire',5);
  await screen('목차',60000);nativeShot('04-cross-platform-chapter');mark('native-chapter-purchase-generation-reader');
  await nav(readerPath('wealth',reading,'wealth.acquire'),'document.querySelectorAll(".official-report-view .official-report-section").length===1');await shot('05-web-chapter-reader');mark('web-cross-read-native-chapter');
  deep('narrative?view=catalog');await press('narrative-specialty-business',8);await screen('저장된 출생 정보 확인 완료');nativeShot('05-native-birth');mark('native-birth-confirmed');
  await press('narrative-rehearsal-buy-business',8);
  await screen('구매 완료');nativeShot('05-native-purchase');mark('native-verified-purchase');
  const purchasePid=await restart('narrative?view=library');await screen('narrative-generate-business-base',60000);nativeShot('06-purchased-restart');mark('native-restart-purchased',purchasePid);
  await press('narrative-generate-business-base',8);
  const running=await until(async()=>{const i=(await api(route+'library')).body.data.items.find(i=>i.specialtyId==='business'&&i.chapterId===null);return i&&['queued','leased','generating','validating','waiting_source'].includes(i.status)?i:null},'business active job',15000);
  const generatingPid=await restart('narrative?view=library');const resumed=await until(async()=>{const i=(await api(route+'library')).body.data.items.find(i=>i.specialtyId==='business'&&i.chapterId===null);return i?.jobId===running.jobId?i:null},'same persisted job');assert.equal(resumed.jobId,running.jobId);await screen('narrative-read-business-base',90000);nativeShot('06-generation-restart');mark('native-restart-during-generation',{...generatingPid,jobId:running.jobId,status:resumed.status});
  deep('narrative?view=library');await openNativeReader('narrative-read-business-base');nativeShot('06-native-generated-reader');mark('native-purchase-generate-read');
  library=(await api(route+'library')).body.data.items;const business=library.find(i=>i.specialtyId==='business'&&i.chapterId===null);assert.equal(business.status,'ready');await nav(readerPath('business',business.readingId),'document.querySelectorAll(".official-report-view .official-report-section").length===7');await shot('06-web-cross-read-native-purchase');mark('web-cross-read-native');
  const readyPid=await restart('narrative?view=library');await openNativeReader('narrative-read-business-base');nativeShot('07-relaunch-library');mark('native-relaunch',readyPid);
  await press('내 해설 보관함',8);await openNativeReader('narrative-read-wealth-wealth.acquire');nativeShot('07-reopen-chapter');mark('native-reopen-chapter');
  assert.equal((await api('/__narrative_rehearsal/audit')).body.data.dispatches,3);assert.equal((await api('/__narrative_rehearsal/audit')).body.data.grants,3);mark('native-reopen-no-new-generation-or-purchase');
 }catch(e){nativeError=e.message;console.error('NATIVE_REHEARSAL_FAILED',nativeError);try{nativeShot('failure')}catch{}}
 if(!(await api(route+'library')).body.data.items.some(i=>i.chapterId==='wealth.acquire')){
  await nav(readerPath('wealth',reading),'document.querySelectorAll(".official-report-view .official-report-section").length===7');
  await click('[data-testid=rehearsal-buy-chapter]');await wait('Array.from(document.querySelectorAll("#saju-product-detail li a")).some(a=>a.href.includes("wealth.acquire"))');await click('#saju-product-detail li a[href*="wealth.acquire"]');await wait('document.querySelector("[data-testid=saju-generate]:not(:disabled)")!==null');await click('[data-testid=saju-generate]:not(:disabled)');await wait('document.querySelectorAll(".official-report-view .official-report-section").length===1',45000);await shot('05-web-chapter-reader');mark('web-chapter-purchase-generation-reader-fallback');
 }
 const reader=await api(route+'reader&readingId='+reading+'&specialtyId=wealth&target=chapter&chapterId=wealth.acquire');assert.equal(reader.body.data.artifact.authority,'preview_only');
 await nav(readerPath('wealth',reading,'wealth.accumulate'),'document.querySelector(".product-page main [role=alert]")!==null');assert.equal(await evaluate('document.querySelector(".official-report-view")===null'),true);mark('unowned-chapter-blocked');
 const beforeCancel=(await api('/__narrative_rehearsal/audit')).body.data;assert.equal(beforeCancel.dispatches,nativeError?beforeCancel.artifacts:3);assert.equal(beforeCancel.plaintext,0);assert.equal(beforeCancel.encrypted,beforeCancel.artifacts);
 assert.equal((await api('/__narrative_rehearsal/cancel-chapter','POST',{})).status,200);
 await nav(readerPath('wealth',reading,'wealth.acquire'),'document.querySelector("[role=alert]")!==null');assert.equal(await evaluate('document.querySelector(".official-report-view")===null'),true);await shot('07-web-revoked');mark('web-revoked');
 if(!nativeError){await restart('narrative?view=reader&specialty=wealth&reading='+reading+'&chapter=wealth.acquire');const denied=await screen('열람 권한을 확인할 수 없습니다.',60000);assert.ok(!denied.includes('narrative-reader-content'));nativeShot('08-revoked');mark('native-revoked')}
 const base=await api(route+'reader&readingId='+reading+'&specialtyId=wealth&target=base');assert.equal(base.status,200);
 if(!nativeError){const business=(await api(route+'library')).body.data.items.find(i=>i.specialtyId==='business'&&i.chapterId===null);assert.equal((await api('/__narrative_rehearsal/cancel-base','POST',{})).status,200);await nav(readerPath('business',business.readingId),'document.querySelector("[role=alert]")!==null');assert.equal(await evaluate('document.querySelector(".official-report-view")===null'),true);await shot('08-web-base-revoked');mark('web-base-revoked');await restart('narrative?view=reader&specialty=business&reading='+business.readingId);const denied=await screen('열람 권한을 확인할 수 없습니다.',60000);assert.ok(!denied.includes('narrative-reader-content'));nativeShot('08-native-base-revoked');mark('native-base-revoked')}
 await evaluate('localStorage.removeItem("myeongha.memberSession.v1");true');await login(process.env.MYEONGHA_REHEARSAL_OTHER_EMAIL);await nav(readerPath('wealth',reading),'document.querySelector("[role=alert]")!==null');assert.equal(await evaluate('document.querySelector(".official-report-view")===null'),true);await shot('08-web-other-account-denied');mark('other-account-denied');
 await evaluate('localStorage.removeItem("myeongha.memberSession.v1");true');await login(process.env.MYEONGHA_REHEARSAL_EMAIL);ownerBearer=await evaluate('JSON.parse(localStorage.getItem("myeongha.memberSession.v1")).accessToken');await nav(readerPath('wealth',reading),'document.querySelectorAll(".official-report-view .official-report-section").length===7');
 assert.equal((await api('/__narrative_rehearsal/erase','POST',{})).status,200);
 assert.equal((await api(route+'reader&readingId='+reading+'&specialtyId=wealth&target=base')).status,401);mark('erased-account-api-denied');
 await nav(readerPath('wealth',reading),'document.querySelector("main")!==null');await wait('document.querySelector(".product-page main").innerText.includes("\ub85c\uadf8\uc778")&&document.querySelector(".official-report-view")===null');await shot('09-web-erasure-denied');mark('web-erasure-denied');
 if(!nativeError){await restart('narrative?view=reader&specialty=wealth&reading='+reading);const denied=await screen('로그인이 필요합니다.',60000);assert.ok(!denied.includes('narrative-reader-content'));nativeShot('09-erased-account');mark('native-erasure-denied');await restart('narrative?view=library');await screen('로그인이 필요합니다.',60000);nativeShot('10-erased-library');mark('native-erased-library-denied')}
 if(nativeError)throw Error('Native: '+nativeError);
}catch(e){if(ws){try{await shot('failure-web');console.log('FAILURE_PAGE',await evaluate('document.body.innerText.slice(0,1800)'))}catch{}}throw e;}finally{
 if(ws)ws.close();if(browser)browser.kill();vite.kill();if(metro)metro.kill();try{rmSync(temp,{recursive:true,force:true})}catch{}writeFileSync(join(dir,'live-ui-db-result.json'),JSON.stringify({steps,shots},null,2));
}

import {spawn,spawnSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {classifyNarrativeAndroidWindow} from './narrative-android-window.mjs';
if(process.env.MYEONGHA_LOCAL_NARRATIVE_REHEARSAL!=='explicit-local-only'||(process.env.MYEONGHA_EXPERT_V11_USER_UI!=='explicit-local-only'&&process.env.MYEONGHA_TEMPORAL_ANDROID!=='1'))throw Error('LOCAL_ONLY');
const temporalAndroid=process.env.MYEONGHA_TEMPORAL_ANDROID==='1'&&process.env.MYEONGHA_TEMPORAL_SIGNED==='explicit-local-only';
if(!temporalAndroid&&process.env.MYEONGHA_EXPERT_V11_V3_UI!=='explicit-local-only')throw Error('V3_UI_ONLY');
const focused=process.env.MYEONGHA_CLOSURE_FOCUSED==='1';
const androidClosure=true;
const split=process.env.MYEONGHA_V3_SPLIT_UI==='1';
const residual=process.env.MYEONGHA_V3_RESIDUAL_UI==='1';
const retentionUi=process.env.MYEONGHA_V3_RETENTION_UI==='1';
if(residual&&!split)throw Error('RESIDUAL_REQUIRES_SPLIT');
const dir=resolve('docs/operations/evidence/saju-expert-v11-v3-residual-final-20261204/'+(temporalAndroid?'temporal-android-'+new Date().toISOString().replace(/[:.]/g,'-'):retentionUi?'retention-ui-'+new Date().toISOString().replace(/[:.]/g,'-'):split?'split-ui-'+new Date().toISOString().replace(/[:.]/g,'-'):'android-closure-retry-2')),temp=mkdtempSync(join(tmpdir(),'myeongha-live-ui-'));
mkdirSync(dir,{recursive:true});const steps=[],shots=[];const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const mark=(name,detail)=>{steps.push({name,detail});console.log(name==='native-cold-launch-first-attempt-failed'?'UI_DB_FIRST_ATTEMPT_FAIL':'UI_DB_PASS',name,detail??'');writeFileSync(join(dir,'live-ui-db-progress.json'),JSON.stringify({steps,shots},null,2))};
const until=async(fn,desc,ms=40000)=>{const end=Date.now()+ms;let last;while(Date.now()<end){try{const x=await fn();if(x)return x}catch(e){last=e.message}await sleep(250)}throw Error('timeout '+desc+' '+(last??''))};
const vite=temporalAndroid?null:spawn(process.execPath,['node_modules/vite/bin/vite.js','--config','apps/web/vite.config.ts','--mode','narrative-rehearsal','--port','4173','--strictPort'],{env:process.env,stdio:['ignore','pipe','pipe']});
vite?.stdout.on('data',d=>process.stdout.write(d));vite?.stderr.on('data',d=>process.stderr.write(d));
const origin='http://127.0.0.1:4173';
let browser,ws,seq=0,metro,ownerBearer,nativeActive=false;
const pending=new Map();
const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
const evaluate=async(expression)=>{const v=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(v.exceptionDetails)throw Error(JSON.stringify(v.exceptionDetails));return v.result.value};
const wait=async(expression,ms)=>until(()=>evaluate(expression),expression,ms);
async function shot(name){const m=await cdp('Page.getLayoutMetrics');const result=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width:m.cssContentSize.width,height:Math.min(m.cssContentSize.height,9000),scale:1}});const file=name+'.png';writeFileSync(join(dir,file),Buffer.from(result.data,'base64'));shots.push(file)}
async function nav(path,expr){const expected=origin+'/'+path;await cdp('Page.navigate',{url:expected});await wait('location.href.split("#")[0]==='+JSON.stringify(expected)+' && document.readyState!=="loading" && ('+expr+')')}
async function click(selector){await wait('document.querySelector('+JSON.stringify(selector)+')&&!document.querySelector('+JSON.stringify(selector)+').disabled');await evaluate('document.querySelector('+JSON.stringify(selector)+').click();true')}
async function api(path,method='GET',body){const res=await fetch('http://127.0.0.1:4179'+path,{method,headers:{authorization:'Bearer '+ownerBearer,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:res.status,body:await res.json()}}
const scope='.product-page main',route='/api/me?__myeongha_narrative_route=';
async function login(email){await nav('auth.html?next=hall.html','document.querySelector("#auth-email")!==null');await evaluate('document.querySelector("#auth-email").value='+JSON.stringify(email)+';document.querySelector("#auth-password").value='+JSON.stringify(process.env.MYEONGHA_REHEARSAL_PASSWORD)+';document.querySelector("#auth-submit").click();true');await wait('location.pathname.endsWith("/hall.html") && document.querySelector("main")!==null',60000)}
const readerPath=(specialty,reading,chapter)=>'reading-detail.html?view=reader&specialty='+specialty+'&reading='+reading+(chapter?'&chapter='+chapter:'');
const nativeDir=join(dir,'native');mkdirSync(nativeDir,{recursive:true});let selectedPdfFolder='/sdcard/Download';
const adb=join(process.env.LOCALAPPDATA??'','Android','Sdk','platform-tools','adb.exe');
function adbCall(args,timeout=10000){return spawnSync(adb,args,{encoding:'utf8',timeout,windowsHide:true,maxBuffer:64*1024*1024})}
function recoverAdb(){const probe=adbCall(['devices'],3000);if(probe.status===0){if(/emulator-5554\s+device/.test(probe.stdout))return;throw Error('ADB emulator not online: '+probe.stdout)}if(process.platform!=='win32')throw Error('ADB recovery requires Windows isolated emulator');const reset=spawnSync('powershell.exe',['-NoProfile','-Command',"$p=Get-NetTCPConnection -LocalPort 5037 -State Listen -ErrorAction SilentlyContinue; if($p){$w=Get-CimInstance Win32_Process -Filter ('ProcessId='+$p.OwningProcess); if($w.Name -eq 'adb.exe' -and $w.CommandLine -match 'fork-server server'){Stop-Process -Id $w.ProcessId -Force}else{exit 2}}"],{encoding:'utf8',timeout:12000,windowsHide:true});if(reset.status!==0)throw Error('ADB server reset blocked');assert.equal(adbCall(['start-server']).status,0);const devices=adbCall(['devices']);assert.equal(devices.status,0);assert.match(devices.stdout,/emulator-5554\s+device/);assert.equal(adbCall(['-s','emulator-5554','reverse','tcp:18765','tcp:18765']).status,0);console.log('ADB_RECOVERED',new Date().toISOString())}
function a(...args){let r=adbCall(['-s','emulator-5554',...args],15000);if(r.status!==0&&(r.error?.code==='ETIMEDOUT'||/offline|closed|no devices/i.test(r.stderr??''))){console.log('ADB_TRANSPORT_FAILURE',args.slice(0,2).join(' '),r.error?.code??r.stderr);recoverAdb();if(args[0]==='shell'&&['getprop','pidof','cat','uiautomator','pm'].includes(args[1])||args[0]==='reverse')r=adbCall(['-s','emulator-5554',...args],15000);else throw Error('ADB recovered; action outcome uncertain: '+args.slice(0,2).join(' '))}if(r.status!==0)throw Error('adb '+args.slice(0,2).join(' ')+' '+(r.error?.code??r.stderr));return r.stdout}
function pdfFilesAt(folder){assert.ok(['/sdcard/Download','/sdcard/Download/MyeongHa'].includes(folder),'unexpected fixture directory');return a('shell',`if [ -d '${folder}' ]; then find '${folder}' -maxdepth 1 -type f -name 'myeongha-*.pdf' -print; fi`).split(/\r?\n/).map(x=>x.trim()).filter(Boolean)}
function savedPdfFiles(folder=selectedPdfFolder){
 if(folder.startsWith('/sdcard/Download'))return {location:'Downloads',folder,files:pdfFilesAt(folder)};
 const appFiles=a('shell','run-as','host.exp.exponent','sh','-c',"find files -type f -name 'myeongha-*.pdf'").split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 return {location:'app documents',folder,files:appFiles};
}
function pullSavedPdf(location,file,local){
 if(location==='Downloads'){a('pull',file,local);return}
 const r=spawnSync(adb,['-s','emulator-5554','exec-out','run-as','host.exp.exponent','cat',file],{encoding:null,timeout:30000,windowsHide:true,maxBuffer:64*1024*1024});
 assert.equal(r.status,0,r.stderr?.toString()??'app document PDF pull failed');writeFileSync(local,r.stdout);
}
function dump(){a('shell','uiautomator','dump','/sdcard/myeongha-live-ui.xml');return a('shell','cat','/sdcard/myeongha-live-ui.xml')}
function appDump(){const xml=dump(),kind=classifyNarrativeAndroidWindow(xml);if(kind==='notification_shade'){console.log('NATIVE_SYSTEM_SHADE_DETECTED');a('shell','cmd','statusbar','collapse');return null}return kind==='app'?xml:null;}
const nodes=x=>[...x.matchAll(/<node\b[^>]*>/g)].map(m=>m[0]);
const label=n=>n.match(/(?:text|content-desc)="([^"]+)"/)?.[1]??'';
function tap(n){const b=n.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);if(!b)throw Error('no bounds');a('shell','input','tap',String(Math.round((+b[1]+ +b[3])/2)),String(Math.round((+b[2]+ +b[4])/2)))}
function swipe(direction='down'){const [from,to]=direction==='down'?['1850','750']:['750','1850'];a('shell','input','swipe','540',from,'540',to,'350')}
const visible=(x,text)=>nodes(x).find(n=>n.includes('text="'+text+'"')||n.includes('content-desc="'+text+'"'));
async function screen(text,ms=40000,{scroll=true}={}){let attempts=0;return until(()=>{const x=appDump();if(!x)return null;if(x.includes(text))return x;if(scroll&&++attempts%3===0&&attempts<24)swipe(attempts<12?'down':'up');return null},'native '+text,ms)}
async function openNativeReader(id){
 await sleep(1800);
 for(let attempt=0;attempt<3;attempt++){
  if(appDump()?.includes('narrative-reader-content'))return;
  await press(id,8);await sleep(1800);
  try{await screen('narrative-reader-content',18000);return}catch(e){console.log('NATIVE_READER_RETRY',id,attempt+1)}
 }
 throw Error('native Reader navigation failed '+id);
}
async function dismissExpoWarning(){const x=dump();if(!x.includes("Can't perform a React state update"))return;const close=nodes(x).find(n=>n.includes('NAF="true"')&&/bounds="\[9\d\d,2\d\d\d\]\[10\d\d,2\d\d\d\]"/.test(n));if(close){tap(close);sleep(250)}}
async function press(text,scroll=5){for(const direction of ['down','up'])for(let i=0;i<=scroll;i++){dismissExpoWarning();const x=await until(()=>{const app=appDump();if(app)return app;const raw=dump();return raw.includes('package="host.exp.exponent"')?raw:null},'native foreground',20000),n=nodes(x).find(n=>n.includes('resource-id="'+text+'"'))??visible(x,text);if(n&&!n.includes('enabled="false"')){const b=n.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);if(b&&Number(b[4])>2050&&i<scroll){swipe('down');await sleep(450);continue}tap(n);await sleep(600);return}if(i<scroll){swipe(direction);await sleep(400)}}throw Error('native control '+text)}
async function waitForAndroidPdfHandoff(stage){
 const state=await until(()=>{const xml=dump(),focus=a('shell','dumpsys','window').split(/\r?\n/).find(v=>v.includes('mCurrentFocus'))??'';
  if(/Allow .* to access folder|Allow access for/u.test(xml))return {kind:'permission',xml,focus};
  if(/documentsui/i.test(xml+' '+focus))return {kind:'picker',xml,focus};
  if(/permissioncontroller/i.test(focus)&&/Allow|허용/u.test(xml))return {kind:'permission',xml,focus};
  if(/intentresolver/i.test(focus))return {kind:'chooser',xml,focus};
  if(/pdf|chrome|docs/i.test(focus))return {kind:'viewer',xml,focus};
  if(/PDF를 .*저장|PDF .*저장/u.test(xml))return {kind:'app',xml,focus};
  return null;
 },stage,45000);
 if(state.kind==='app'){
  try{const viewer=await until(()=>{const xml=dump(),focus=a('shell','dumpsys','window').split(/\r?\n/).find(v=>v.includes('mCurrentFocus'))??'';return /pdf|chrome|docs/i.test(focus)?{kind:'viewer',xml,focus}:null},stage+' PDF viewer launch',6000);return viewer}catch{}
 }
 if(state.kind==='picker'){
  let folder=state.xml;
  const useCurrent=()=>nodes(folder).find(n=>n.includes('resource-id="android:id/button1"')&&n.includes('text="USE THIS FOLDER"')&&n.includes('enabled="true"'));
  let use=null;
  const existing=visible(folder,'MyeongHa');
  if(existing){
   tap(existing);folder=await until(()=>{const xml=dump();return xml.includes('text="MyeongHa"')&&nodes(xml).some(n=>n.includes('resource-id="android:id/button1"')&&n.includes('text="USE THIS FOLDER"'))?xml:null},'Android MyeongHa folder',15000);
   use=useCurrent();selectedPdfFolder='/sdcard/Download/MyeongHa';
  }else{
   const create=nodes(folder).find(n=>n.includes('resource-id="com.google.android.documentsui:id/action_button"'));
   if(create){
    tap(create);
    const dialog=await until(()=>{const xml=dump();return xml.includes('class="android.widget.EditText"')&&xml.includes('text="New folder"')?xml:null},'Android new folder dialog',10000);
    const field=nodes(dialog).find(n=>n.includes('class="android.widget.EditText"'));assert.ok(field,'Android new folder name field missing');tap(field);a('shell','input','text','MyeongHa');
    const filled=await until(()=>{const xml=dump();return xml.includes('text="MyeongHa"')&&nodes(xml).some(n=>n.includes('resource-id="android:id/button1"')&&n.includes('text="OK"')&&n.includes('enabled="true"'))?xml:null},'Android new folder name entered',10000);
    const ok=nodes(filled).find(n=>n.includes('resource-id="android:id/button1"')&&n.includes('text="OK"')&&n.includes('enabled="true"'));assert.ok(ok);tap(ok);
    folder=await until(()=>{const xml=dump();return xml.includes('text="MyeongHa"')&&nodes(xml).some(n=>n.includes('resource-id="android:id/button1"')&&n.includes('text="USE THIS FOLDER"')&&n.includes('enabled="true"'))?xml:null},'Android MyeongHa folder created',15000);
    use=useCurrent();selectedPdfFolder='/sdcard/Download/MyeongHa';
   }else{
    use=useCurrent();selectedPdfFolder='/sdcard/Download';
    if(!use){writeFileSync(join(nativeDir,'retention-folder-picker-failure.xml'),folder);try{nativeShot('retention-folder-picker-failure',folder)}catch{}throw Error('Android Downloads folder cannot be selected and a child folder cannot be created: '+nodes(folder).map(label).filter(Boolean).join(' | '))}
   }
  }
  use=nodes(folder).find(n=>n.includes('resource-id="android:id/button1"')&&n.includes('text="USE THIS FOLDER"')&&n.includes('enabled="true"'))??use;
  assert.ok(use,'Android Downloads folder selection button is unavailable');tap(use);
  return waitForAndroidPdfHandoff(stage+' after folder selection');
 }
 if(state.kind==='permission'){
  const allow=nodes(state.xml).find(n=>n.includes('resource-id="android:id/button1"')&&(n.includes('text="ALLOW"')||n.includes('text="Allow"')||n.includes('text="허용"')));
  assert.ok(allow,'SAF folder permission confirmation missing');tap(allow);
  return waitForAndroidPdfHandoff(stage+' after permission');
 }
 if(state.kind==='chooser'){
  const choice=['Chrome','Drive PDF Viewer','PDF Viewer','Files'].map(x=>visible(state.xml,x)).find(Boolean);
  assert.ok(choice,'No PDF viewer app is available in the Android chooser');
  tap(choice);
  let once;
  try{once=await until(()=>{const xml=dump();const n=visible(xml,'Just once')??visible(xml,'이번만')??visible(xml,'항상');return n?{xml,node:n}:null},'Android PDF viewer choice',10000)}catch{}
  if(once)tap(once.node);
  return waitForAndroidPdfHandoff(stage+' after viewer choice');
 }
 return state;
}
function nativeShot(name,matchedXml){const r=spawnSync(adb,['-s','emulator-5554','exec-out','screencap','-p']);assert.equal(r.status,0);assert.equal(r.stdout[0],137);writeFileSync(join(nativeDir,name+'.png'),r.stdout);shots.push('native/'+name+'.png');try{writeFileSync(join(nativeDir,name+'.xml'),matchedXml??dump())}catch(e){console.log('NATIVE_XML_CAPTURE_FAILED',e.message)}}
function deep(path){a('shell','am','start','-W','-a','android.intent.action.VIEW','-d',"'exp://127.0.0.1:18765/--/"+path+"'",'host.exp.exponent')}
function appPid(){const r=adbCall(['-s','emulator-5554','shell','pidof','host.exp.exponent']);if(r.error)throw r.error;return (r.stdout??'').trim()}
async function waitForColdNarrative(pid){
 try{await screen('narrative-nav-catalog',20000,{scroll:false});return}
 catch(first){
  const focus=a('shell','dumpsys','window').split(/\r?\n/).find(line=>line.includes('mCurrentFocus'))??'';
  if(!/com\.google\.android\.apps\.nexuslauncher\/|com\.android\.launcher3\//u.test(focus)||appPid()!==pid)throw first;
  mark('native-cold-launch-first-attempt-failed',{pid,reason:first.message});
  console.log('NATIVE_EXPO_COLD_LAUNCH_RETRY',pid,focus.trim());
  writeFileSync(join(nativeDir,'expo-cold-launch-'+pid+'.txt'),focus+'\n'+first.message);
  deep('narrative');
  await screen('narrative-nav-catalog',70000,{scroll:false});
  mark('native-cold-launch-retry-recovered',{pid});
 }
}
async function restart(path){const before=appPid();assert.ok(before,'app must be running');a('shell','am','force-stop','host.exp.exponent');await until(()=>!appPid(),'app process stopped',12000);a('reverse','tcp:18765','tcp:18765');deep('narrative');const after=await until(()=>appPid(),'app process restarted',30000);assert.notEqual(after,before);console.log('NATIVE_PROCESS_RESTART',before,after);try{await waitForColdNarrative(after);if(path==='narrative?view=library'){await press('narrative-nav-library',0);await screen('narrative-nav-library',30000)}else{deep(path)}await sleep(1800);return {before,after}}finally{if(androidClosure){const r=adbCall(['-s','emulator-5554','logcat','-d','-t','800','-s','AndroidRuntime','ReactNativeJS','Expo'],10000);writeFileSync(join(nativeDir,'restart-'+after+'.log'),r.stdout??'')}}}
async function nativeStart(){
 await until(()=>a('shell','getprop','sys.boot_completed').trim()==='1','Android boot',60000);
 const pkgs=a('shell','pm','list','packages','host.exp.exponent');if(!pkgs.includes('host.exp.exponent')){const apk=join(tmpdir(),'Expo-Go-57.0.9-myeongha-ui-test.apk');if(!existsSync(apk))throw Error('Expo Go missing');a('install',apk)}
 // Emulator created by this rehearsal; only its disposable Expo Go app data is cleared.
 a('shell','pm','clear','host.exp.exponent');a('reverse','tcp:18765','tcp:18765');
 let existingMetro=false;
 try{const status=await fetch('http://127.0.0.1:18765/status',{signal:AbortSignal.timeout(1500)});existingMetro=status.ok&&(await status.text()).includes('packager-status:running')}catch{}
 if(existingMetro){
  const r=await fetch('http://127.0.0.1:18765/',{headers:{'expo-platform':'android','accept':'application/expo+json,application/json'},signal:AbortSignal.timeout(5000)});
  const manifest=await r.json();
  assert.equal(manifest.extra?.expoClient?.slug,'myeongha-mobile');
  assert.equal(resolve(manifest.extra?.expoGo?.developer?.projectRoot??''),resolve('apps/mobile'));
  console.log('REUSE_VERIFIED_PROJECT_METRO');
 }else{
 metro=spawn(process.execPath,[resolve('node_modules/expo/bin/cli'),'start','--offline','--port','18765'],{cwd:resolve('apps/mobile'),env:{...Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^VITEST|^JEST_WORKER_ID$|^NODE_ENV$/.test(k))),NODE_ENV:'development',CI:'1',EXPO_OFFLINE:'1',EXPO_NO_TELEMETRY:'1',EXPO_PUBLIC_MYEONGHA_API_ORIGIN:'http://10.0.2.2:4179',MYEONGHA_LOCAL_NATIVE_UI_SMOKE:'1'},stdio:['ignore','pipe','pipe']});
 metro.stdout.on('data',d=>process.stdout.write(d));metro.stderr.on('data',d=>process.stderr.write(d));
 }
 nativeActive=true;
 await until(async()=>{const r=await fetch('http://127.0.0.1:18765/status');return(await r.text()).includes('packager-status:running')},'Metro',60000);
 deep(temporalAndroid?'my':'narrative');
 let x=await until(()=>{const x=appDump();return x&&(x.includes('Continue')||x.includes('SPECIALIST READINGS')||temporalAndroid&&x.includes('member-email'))?x:null},'native launch',100000);
 if(x.includes('Continue')){tap(visible(x,'Continue'));await sleep(600);a('shell','input','keyevent','4')}
 if(!temporalAndroid){await screen('ISOLATED REHEARSAL',90000);nativeShot('01-catalog')}
 deep('my');await sleep(1000);
 await press('member-email',6);
 a('shell','input','text',process.env.MYEONGHA_REHEARSAL_EMAIL);
 a('shell','input','keyevent','4');await sleep(600);
 await press('member-password',3);
 a('shell','input','text',process.env.MYEONGHA_REHEARSAL_PASSWORD);
 a('shell','input','keyevent','4');await sleep(600);
 await press('member-sign-in',3);
 console.log('NATIVE_LOGIN_SUBMITTED');await sleep(1800);const loginXml=dump();writeFileSync(join(nativeDir,'login-after-submit.xml'),loginXml);nativeShot('login-after-submit',loginXml);console.log('NATIVE_LOGIN_SCREEN',JSON.stringify(nodes(loginXml).map(label).filter(Boolean).slice(-18)));
 await screen('member-sign-out',45000); mark('native-authenticated-account-confirmed');
 await sleep(1000);
 if(!temporalAndroid){deep('narrative?view=library');await screen('\uc5f4\ub78c \uac00\ub2a5',40000);nativeShot('02-authenticated-library');mark('native-member-login');mark('native-authenticated-library')}
}
async function nativeLoginAs(email){
 deep('my');await sleep(1200);await press('member-sign-out',16);
 await press('member-email',12);a('shell','input','text',email);a('shell','input','keyevent','4');await sleep(500);
 await press('member-password',6);a('shell','input','text',process.env.MYEONGHA_REHEARSAL_PASSWORD);a('shell','input','keyevent','4');await sleep(500);
 await press('member-sign-in',6);await screen('member-sign-out',45000);await sleep(1000);
}
async function nativeLocale(locale){
 deep('my');await sleep(1000);
 const id='ui-locale-'+locale;
 for(let attempt=0;attempt<3;attempt++){
  await press(id,20);
  try{const selected=await until(()=>{const x=dump();return nodes(x).find(n=>n.includes('resource-id="'+id+'"')&&(n.includes('selected="true"')||n.includes('checked="true"')))},'selected locale '+locale,12000);
   assert.ok(selected);await sleep(1200);mark('native-locale-selected-'+locale);return;
  }catch(e){console.log('NATIVE_LOCALE_SELECTION_RETRY',locale,attempt+1,e.message)}
 }
 throw Error('Native locale selection not confirmed '+locale);
}
const nativeReaderPath=(specialty,reading,chapter)=>'narrative?view=reader&specialty='+specialty+'&reading='+reading+(chapter?'&chapter='+chapter:'');
let nativeError=null;
async function currentOwner(){
 ownerBearer=await evaluate('JSON.parse(localStorage.getItem("myeongha.memberSession.v1")).accessToken');
 assert.ok(ownerBearer);
}
async function switchUser(email){
 await evaluate('localStorage.removeItem("myeongha.memberSession.v1");true');
 await login(email);await currentOwner();
}
async function owned(specialty,chapterId=null){
 const response=await api(route+'library');assert.equal(response.status,200);
 return response.body.data.items.find(i=>i.specialtyId===specialty&&i.chapterId===chapterId);
}
const readReady=async(specialty,chapterId=null)=>until(async()=>{const item=await owned(specialty,chapterId);return item?.status==='ready'?item:null},'ready '+specialty+' '+chapterId,100000);
async function waitEditorialReady(specialty,chapterId=null){
 const item=await until(async()=>{
  const current=await owned(specialty,chapterId);
  return current&&(['ready','held','terminal_failed','revoked'].includes(current.status)||current.queueReason==='worker_unavailable')?current:null;
 },'editorial ready '+specialty+' '+(chapterId??'base'),1200000);
 assert.equal(item.status,'ready','Editorial issuance stopped: '+(item.queueReason??item.status));
 return item;
}
async function readUi(specialty,item,chapterId=null){
 await nav(readerPath(specialty,item.readingId,chapterId),'document.querySelectorAll(".official-report-view .official-report-section").length>0');
 if(chapterId===null)assert.equal(await evaluate('document.querySelectorAll(".official-report-view .official-report-section").length'),7);
 assert.equal(await evaluate('document.querySelectorAll(".official-report-view [data-source-state]").length===document.querySelectorAll(".official-report-view .official-report-section").length'),true);
 const data=await api(route+'reader&readingId='+item.readingId+'&specialtyId='+specialty+'&target='+(chapterId?'chapter&chapterId='+chapterId:'base'));
 assert.equal(data.status,200);assert.equal(data.body.data.artifact.authority,'preview_only');assert.equal(data.body.data.artifact.engineVersion,'expert_v11_preview');
 assert.equal(data.body.data.artifact.jobId,item.jobId);return data.body.data;
}
async function webBase(specialty){
 await nav('reading.html?view=detail&specialty='+specialty,'document.querySelector("[data-testid=rehearsal-buy-base]")!==null');
 await shot('web-'+specialty+'-birth');
 await click('[data-testid=rehearsal-buy-base]');await wait('document.querySelector("[data-testid=saju-generate]:not(:disabled)")!==null');mark('web-purchase-'+specialty);
 await click('[data-testid=saju-generate]:not(:disabled)');const item=await readReady(specialty);
 await readUi(specialty,item);await shot('web-'+specialty+'-base-reader');mark('web-base-reader-'+specialty);return item;
}
async function webChapter(baseItem,chapterId,{pair=false}={}){
 const specialty=baseItem.specialtyId;
 let item=await owned(specialty,chapterId);
 if(!item){
  await readUi(specialty,baseItem);
  await click(pair?'[data-testid=v11-pair-purchase]':'[data-testid=rehearsal-buy-chapter][data-chapter-id="'+chapterId+'"]');
  item=await until(()=>owned(specialty,chapterId),'chapter purchase '+chapterId);
  mark('web-purchase-'+chapterId);
 }
 if(item.status==='purchased'){
  await nav(readerPath(specialty,item.readingId,chapterId),'document.querySelector("[data-testid=saju-generate]:not(:disabled)")!==null');
  await click('[data-testid=saju-generate]:not(:disabled)');
 }
 item=await readReady(specialty,chapterId);
 const data=await readUi(specialty,item,chapterId);
 await shot('web-chapter-'+chapterId);mark('web-reader-'+chapterId,{states:data.sections.map(s=>s.state),perspectives:data.sections.map(s=>s.perspective),scope:data.artifact.scope});
 return {item,data};
}
if(temporalAndroid){
 const emu=join(process.env.LOCALAPPDATA,'Android','Sdk','emulator','emulator.exe');
 assert.ok(!/emulator-5554\s+(device|offline)/.test(adbCall(['devices']).stdout??''),'exclusive Android fixture required');
 const emulator=spawn(emu,['-avd','Medium_Phone_API_37.0','-no-snapshot-load','-no-snapshot-save','-memory','2048','-no-window','-no-audio','-gpu','swiftshader_indirect','-no-boot-anim'],{stdio:'ignore',windowsHide:true});
 try{
  await until(()=>/emulator-5554\s+device/.test(adbCall(['devices']).stdout??''),'Android transport',120000);
  await until(()=>a('shell','service','check','window').trim()==='Service window: found','Android window service',120000);
  await nativeStart();
  const login=await fetch('http://127.0.0.1:4179/api/auth/sign-in',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:process.env.MYEONGHA_REHEARSAL_EMAIL,password:process.env.MYEONGHA_REHEARSAL_PASSWORD})});
  assert.equal(login.status,200);ownerBearer=(await login.json()).data.session.accessToken;
  const list=await api('/__narrative_rehearsal/temporal-fixtures');assert.equal(list.status,200);
  const items=list.body.data;assert.deepEqual(items.map(x=>x.component),['month','year']);
  for(const item of items){
   deep('reading/'+item.readingId);await screen('official-reading-ready',60000);
   await screen('official-temporal-download',45000);
   const baseline=new Set([...pdfFilesAt('/sdcard/Download'),...pdfFilesAt('/sdcard/Download/MyeongHa')]);
   await press('official-temporal-download',8);
   const handoff=await waitForAndroidPdfHandoff(item.component+' PDF save');
   assert.equal(handoff.kind,'viewer');nativeShot(item.component+'-pdf-viewer',handoff.xml);
   const file=await until(()=>[...pdfFilesAt('/sdcard/Download'),...pdfFilesAt('/sdcard/Download/MyeongHa')].find(f=>!baseline.has(f)&&f.includes('myeongha-'+item.component)),'saved '+item.component,30000);
   const local=join(temp,item.component+'.pdf');a('pull',file,local);
   const bytes=readFileSync(local);assert.equal(bytes.subarray(0,5).toString(),'%PDF-');mark('temporal-android-'+item.component+'-file-viewer',{bytes:bytes.length});
   a('shell','input','keyevent','4');await screen('official-reading-ready',45000);
  }
  assert.equal((await api('/__narrative_rehearsal/temporal-expire','POST',{})).status,200);
  for(const item of items){
   deep('reading/'+item.readingId);const xml=await screen('official-temporal-expired',60000);
   assert.ok(!xml.includes('official-reading-ready')&&!xml.includes('official-temporal-download'));
   nativeShot(item.component+'-expired',xml);mark('temporal-android-'+item.component+'-expired');
  }
 }finally{
  const r=adbCall(['-s','emulator-5554','emu','kill'],10000);console.log('TEMPORAL_EMULATOR_STOP',r.status);
  if(emulator.exitCode===null)emulator.kill();
  if(metro&&metro.exitCode===null){metro.kill();await once(metro,'exit')}
  try{rmSync(temp,{recursive:true,force:true})}catch{}
 }
}else try{
 await until(async()=>{const r=await fetch(origin+'/hall.html');return r.ok},'Vite',60000);
 const editorialBrowser=process.env.MYEONGHA_CUSTOMER_EDITORIAL_UI==='explicit-local-only'&&process.env.MYEONGHA_EDITORIAL_BROWSER_PATH;
 browser=spawn(editorialBrowser||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new',...(editorialBrowser&&process.platform==='linux'?['--no-sandbox']:[]),'--disable-gpu','--disable-background-networking','--disable-sync','--no-first-run','--no-default-browser-check','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:'ignore'});
 const port=await until(()=>{const f=join(temp,'DevToolsActivePort');return existsSync(f)?readFileSync(f,'utf8').split(/\r?\n/)[0]:null},'Chrome');
 const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await once(ws,'open');ws.addEventListener('message',e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}});
 await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Network.enable');await cdp('Network.setBlockedURLs',{urls:['https://*']});await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
 await login(process.env.MYEONGHA_REHEARSAL_EMAIL);await currentOwner();mark('web-login');
 const catalog=(await api(route+'catalog')).body.data;assert.equal(catalog.release.salesEnabled,false);assert.equal(catalog.release.officialIssuanceEnabled,false);assert.equal(catalog.specialties.length,9);assert.equal(catalog.engineChapterCandidates.length,34);assert.equal(catalog.engineChapterCandidates.filter(c=>c.meaningSupport==='bounded').length,8);assert.ok(!catalog.engineChapterCandidates.some(c=>c.chapterId==='romance.reunion'));mark('catalog-9-34-8-held');
 if(process.env.MYEONGHA_CUSTOMER_EDITORIAL_UI==='explicit-local-only'){
  await nav('reading.html','document.querySelectorAll("[data-editorial-product]").length===45&&!document.querySelector("#saju-hub")?.hidden&&document.querySelectorAll("#saju-pillar-grid .saju-pillar").length===4');
  const productIds=await evaluate('Array.from(document.querySelectorAll("[data-editorial-product]"),e=>e.dataset.editorialProduct)');
  assert.equal(new Set(productIds).size,45);await shot('editorial-real-saju-catalog');mark('editorial-catalog-45');
  const baseCard='[data-editorial-product="wealth.base"]';
  await click(baseCard+' .editorial-card-main');
  const titles=await evaluate('Array.from(document.querySelectorAll('+JSON.stringify(baseCard+' dialog[open] .editorial-detail-outline li')+'),e=>e.textContent)');
  assert.ok(titles.length>0);
  const confirm='dialog[open] .saju-design-card[role="dialog"] button:first-of-type';
  await click('dialog[open] [data-testid=rehearsal-buy-base]');
  await click(confirm);
   mark('editorial-auto-generation-expected');
  const item=await waitEditorialReady('wealth');
  assert.equal(item.editorialProductId,'wealth.base');
  await nav(readerPath('wealth',item.readingId),'document.querySelectorAll(".official-report-view .official-report-section").length>0');
  const shown=await evaluate('Array.from(document.querySelectorAll(".official-report-view .official-report-section h2"),e=>e.textContent)');
  assert.deepEqual(shown,titles);
  assert.equal(await evaluate('document.querySelectorAll(".official-report-view [data-source-state]").length'),0);
  assert.equal(await evaluate('document.querySelectorAll(".narrative-editorial-summary").length'),titles.length);
  await shot('editorial-real-reader');mark('editorial-purchased-reader',{sections:titles.length});
  const data=await api(route+'reader&readingId='+item.readingId+'&specialtyId=wealth&target=base');
  assert.equal(data.status,200);assert.equal(data.body.data.artifact.editorial.productId,'wealth.base');
  assert.equal(data.body.data.artifact.period.monthCount,12);
  assert.ok(item.retention?.pdfAvailable);
  const downloadDir=join(temp,'downloads');mkdirSync(downloadDir);
  await cdp('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloadDir});
  await click('[data-testid="narrative-pdf-download"]');
  const file=join(downloadDir,'myeongha-reading.pdf');
  await until(()=>existsSync(file)&&readFileSync(file).subarray(0,5).toString()==='%PDF-','editorial PDF download',30000);
  mark('editorial-pdf-saved',{bytes:readFileSync(file).length});
  await nav('reading.html','!document.querySelector("#saju-hub")?.hidden&&document.querySelectorAll("#saju-pillar-grid .saju-pillar").length===4');
  await click(baseCard+' .editorial-card-main');
  await click('dialog[open] .editorial-detail-addons > summary');
  const deepCard='dialog[open] [data-editorial-product="wealth.acquire"]';
  await click(deepCard+' > summary');
  const deepTitles=await evaluate('Array.from(document.querySelectorAll('+JSON.stringify(deepCard+' > ol li')+'),e=>e.textContent)');
  assert.ok(deepTitles.length>0);
  await click(deepCard+' > button');
  await click('dialog[open] [data-testid=rehearsal-buy-chapter]');
  await click(confirm);
   mark('editorial-auto-generation-expected');
  const deep=await waitEditorialReady('wealth','wealth.acquire');
  assert.equal(deep.editorialProductId,'wealth.acquire');assert.equal(deep.readingId,item.readingId);
  await nav(readerPath('wealth',deep.readingId,'wealth.acquire'),'document.querySelectorAll(".official-report-view .official-report-section").length>0');
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".official-report-view .official-report-section h2"),e=>e.textContent)'),deepTitles);
  assert.ok(deep.retention?.pdfAvailable);await shot('editorial-real-deep-reader');mark('editorial-purchased-deep-reader',{sections:deepTitles.length});
  const audit=(await api('/__narrative_rehearsal/audit')).body.data;
  assert.equal(audit.dispatches,2);assert.equal(audit.encrypted,2);assert.equal(audit.plaintext,0);
  await switchUser(process.env.MYEONGHA_REHEARSAL_OTHER_EMAIL);
  assert.equal((await api(route+'reader&readingId='+item.readingId+'&specialtyId=wealth&target=base')).status,404);
  mark('editorial-other-owner-denied');
  if(process.env.MYEONGHA_INDEPENDENT_EDITORIAL_UI==='explicit-local-only'){
   const prefix='/__narrative_rehearsal/independent/';
   for(const id of ['relationship','compatibility']){
    await nav('reading.html?view=detail&product='+id,'document.querySelector("[data-testid=independent-consent]")!==null');
    await click('[data-testid=independent-consent]');
    await wait('document.querySelector("[data-testid=independent-revoke]")!==null');
   }
   await switchUser(process.env.MYEONGHA_REHEARSAL_EMAIL);
   const independentItems=[];
   for(const id of ['relationship','compatibility','year','month']){
    await nav('reading.html?view=detail&product='+id,'document.querySelector("[data-testid=independent-buy]")!==null');
    const titles=await evaluate('Array.from(document.querySelectorAll("#saju-product-detail ol li"),e=>e.textContent)');
    assert.ok(titles.length>0);
    await click('[data-testid=independent-buy]');
    mark('independent-auto-generation-expected',{productId:id});
    const issued=await until(async()=>{
     const response=await api(prefix+'library');assert.equal(response.status,200);
     const item=response.body.data.find(x=>x.productId===id);
     if(item&&['held','terminal_failed','revoked'].includes(item.status))throw Error('INDEPENDENT_ISSUANCE_HELD_'+id);
     return item?.status==='ready'?item:null;
    },'independent ready '+id,1200000);
    independentItems.push(issued);
    await nav('reading-detail.html?view=reader&product='+id+'&reading='+issued.readingId,'document.querySelectorAll(".official-report-view .official-report-section").length>0');
    assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".official-report-view .official-report-section h2"),e=>e.textContent)'),titles);
    assert.equal(await evaluate('document.querySelectorAll(".official-report-view [data-source-state]").length'),0);
    await shot('independent-reader-'+id);
    if(existsSync(file))rmSync(file);
    await click('[data-testid=independent-pdf-download]');
    await until(()=>existsSync(file)&&readFileSync(file).subarray(0,5).toString()==='%PDF-','independent PDF '+id,30000);
    mark('independent-ui-purchase-reader-pdf-'+id,{sections:titles.length,bytes:readFileSync(file).length});
   }
   await nav('records.html?view=library','Array.from(document.querySelectorAll(".records-reading-card h3")).length>=4');
   await switchUser(process.env.MYEONGHA_REHEARSAL_OTHER_EMAIL);
   for(const item of independentItems)assert.equal((await api(prefix+'reader?'+new URLSearchParams({productId:item.productId,readingId:item.readingId}))).status,404);
   await nav('reading.html?view=detail&product=relationship','document.querySelector("[data-testid=independent-revoke]")!==null');
   await click('[data-testid=independent-revoke]');
   await wait('document.querySelector("[data-testid=independent-revoke]")===null');
   await switchUser(process.env.MYEONGHA_REHEARSAL_EMAIL);
   const pair=independentItems.find(x=>x.productId==='relationship');
   assert.equal((await api(prefix+'reader?'+new URLSearchParams({productId:pair.productId,readingId:pair.readingId}))).status,404);
   const compatibility=independentItems.find(x=>x.productId==='compatibility');
   assert.equal((await api(prefix+'reader?'+new URLSearchParams({productId:compatibility.productId,readingId:compatibility.readingId}))).status,200);
   mark('independent-ui-owner-and-consent-boundary');
  }
 }else{
 await nav('reading.html','document.querySelectorAll("[data-editorial-product]").length===45');await shot('web-catalog');
 const birth=await api('/api/me/birth-profile');assert.equal(birth.status,200);assert.ok(birth.body.data.birthProfile.currentRevision.revisionId);mark('web-birth-profile');
 const wealth=await webBase('wealth');
 const originalOwner=ownerBearer;
 const gen={readingId:wealth.readingId,specialtyId:'wealth',target:{kind:'base'},requestIdempotencyKey:'narrative-ui:'+wealth.readingId+':base'};
 const replay=await api(route+'generate','POST',gen);assert.equal(replay.body.data.job.jobId,wealth.jobId);assert.equal(replay.body.data.job.state,'already_ready');
 await cdp('Page.reload');await wait('document.querySelectorAll(".official-report-view .official-report-section").length===7');const firstAudit=(await api('/__narrative_rehearsal/audit')).body.data;assert.equal(firstAudit.dispatches,1);assert.equal(firstAudit.versioned,1);mark('v3-signed-disk-archive-verified',firstAudit);mark('web-reopen-no-duplicate');
 if(retentionUi){
  assert.ok(wealth.retention?.pdfAvailable);
  const downloadDir=join(temp,'downloads');mkdirSync(downloadDir);
  await cdp('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloadDir});
  const button='[data-testid="narrative-pdf-download"]';
  await click(button);
  const file=join(downloadDir,'myeongha-reading.pdf');
  await until(()=>existsSync(file)&&readFileSync(file).subarray(0,5).toString()==='%PDF-','web PDF download',30000);
  const bytes=readFileSync(file);assert.ok(bytes.length>1000);mark('retention-web-pdf-saved',{bytes:bytes.length});
  assert.equal((await api('/__narrative_rehearsal/retention-test','POST',{phase:'evidence'})).status,200);
  const again=await readReady('wealth');await readUi('wealth',again);assert.ok(again.retention.pdfAvailable);
  rmSync(file);
  await click(button);
  const second=file;
  await until(()=>existsSync(second)&&readFileSync(second).subarray(0,5).toString()==='%PDF-','web PDF after evidence deletion',30000);
  mark('retention-web-pdf-after-real-backup-replay');
  // End browser and engine phase before Android is started.
  ws.close();ws=undefined;if(browser.exitCode===null){browser.kill();await once(browser,'exit')}browser=undefined;vite.kill();
  const emu=join(process.env.LOCALAPPDATA,'Android','Sdk','emulator','emulator.exe');
  const emulatorAlreadyRunning=/emulator-5554\s+device/.test(adbCall(['devices']).stdout??'');
  assert.ok(!emulatorAlreadyRunning||process.env.MYEONGHA_REUSE_ANDROID_EMULATOR==='1','exclusive Android fixture required');
  const emulator=emulatorAlreadyRunning?null:spawn(emu,['-avd','Medium_Phone_API_37.0','-no-snapshot-load','-no-snapshot-save','-memory','2048','-no-window','-no-audio','-gpu','swiftshader_indirect','-no-boot-anim'],{stdio:'ignore',windowsHide:true});
  try{
   await until(()=>/emulator-5554\s+device/.test(adbCall(['devices']).stdout??''),'Android transport',120000);
   await until(()=>a('shell','service','check','window').trim()==='Service window: found','Android window service',120000);
   await nativeStart();
   await openNativeReader('narrative-read-wealth-base');
   const view=await screen('narrative-download-pdf',45000);nativeShot('retention-native-download-button',view);
   const baselineDownloads=pdfFilesAt('/sdcard/Download'),baselineMyeongHa=pdfFilesAt('/sdcard/Download/MyeongHa');
   await press('narrative-download-pdf',12);
   const firstHandoff=await waitForAndroidPdfHandoff('Android PDF first save/open');
   nativeShot('retention-native-pdf-handoff-'+firstHandoff.kind,firstHandoff.xml);writeFileSync(join(nativeDir,'retention-pdf-handoff.txt'),firstHandoff.focus);
   let viewerOpened=firstHandoff.kind==='viewer';
   if(viewerOpened){
    mark('retention-android-pdf-opened');a('shell','input','keyevent','4');
    try{
     const returned=await until(()=>{const xml=dump(),focus=a('shell','dumpsys','window').split(/\r?\n/).find(v=>v.includes('mCurrentFocus'))??'';return classifyNarrativeAndroidWindow(xml)==='app'?{xml,focus}:null},'Android app after PDF viewer return',15000);
     nativeShot('retention-native-pdf-returned',returned.xml);writeFileSync(join(nativeDir,'retention-pdf-return-focus.txt'),returned.focus);console.log('RETENTION_PDF_RETURNED_TO_APP',returned.focus.trim());
    }catch(error){const xml=dump(),focus=a('shell','dumpsys','window').split(/\r?\n/).find(v=>v.includes('mCurrentFocus'))??'';writeFileSync(join(nativeDir,'retention-pdf-return-failure.xml'),xml);writeFileSync(join(nativeDir,'retention-pdf-return-failure.txt'),focus+'\n'+error.message);try{nativeShot('retention-native-pdf-return-failure',xml)}catch{}throw error}
   }else console.log('RETENTION_ANDROID_VIEWER_UNAVAILABLE_FIRST');
   const afterSave=await until(()=>{const x=appDump();return x&&x.includes('resource-id="narrative-pdf-notice"')&&x.includes('저장했습니다')?x:null},'Android saved PDF notice',30000);
   nativeShot('retention-native-pdf-saved-notice',afterSave);
   await screen('narrative-download-pdf',30000);
   const candidates=[['/sdcard/Download',baselineDownloads],['/sdcard/Download/MyeongHa',baselineMyeongHa]].map(([folder,baseline])=>({folder,baseline,files:pdfFilesAt(folder)}));
   const changed=candidates.filter(x=>x.files.some(f=>!x.baseline.includes(f)));assert.equal(changed.length,1,'first Android PDF folder not uniquely identified');selectedPdfFolder=changed[0].folder;
   const firstSaved=savedPdfFiles(),firstBaseline=changed[0].baseline;assert.equal(firstSaved.files.length,firstBaseline.length+1,'first Android PDF not persisted');
   const firstName=firstSaved.files.find(x=>!firstBaseline.includes(x));assert.ok(firstName,'first Android PDF filename was not newly created');
   const firstLocal=join(temp,'android-first-reading.pdf');pullSavedPdf(firstSaved.location,firstName,firstLocal);
   assert.ok(readFileSync(firstLocal).subarray(0,5).toString()==='%PDF-');assert.ok(readFileSync(firstLocal).length>1000);
   await press('narrative-download-pdf',12);
   const secondHandoff=await waitForAndroidPdfHandoff('Android PDF re-download save/open');
   nativeShot('retention-native-pdf-redownload-'+secondHandoff.kind,secondHandoff.xml);
   const secondViewerOpened=secondHandoff.kind==='viewer';
   if(secondViewerOpened){mark('retention-android-pdf-redownload-opened');a('shell','input','keyevent','4')}else console.log('RETENTION_ANDROID_VIEWER_UNAVAILABLE_SECOND');
   const afterSecond=await until(()=>{const x=appDump();return x&&x.includes('resource-id="narrative-pdf-notice"')&&x.includes('저장했습니다')?x:null},'Android re-downloaded PDF notice',30000);
   nativeShot('retention-native-pdf-redownload-saved-notice',afterSecond);
   await screen('narrative-download-pdf',30000);
   const allSaved=savedPdfFiles();assert.equal(allSaved.location,firstSaved.location);assert.equal(allSaved.folder,firstSaved.folder);assert.equal(allSaved.files.length,firstSaved.files.length+1,'second Android PDF not persisted');
   const secondName=allSaved.files.find(x=>!firstSaved.files.includes(x));assert.ok(secondName);
   const secondLocal=join(temp,'android-second-reading.pdf');pullSavedPdf(allSaved.location,secondName,secondLocal);
   assert.ok(readFileSync(secondLocal).subarray(0,5).toString()==='%PDF-');assert.ok(readFileSync(secondLocal).length>1000);
   assert.ok(viewerOpened&&secondViewerOpened,'PDF viewer must open on both downloads');
   mark('retention-android-pdf-saved-redownloaded',{files:2,location:allSaved.location,viewerOpened:true});
   assert.equal((await api('/__narrative_rehearsal/retention-test','POST',{phase:'report'})).status,200);
   await until(()=>{const x=appDump();return x&&!x.includes('narrative-download-pdf')&&!x.includes('narrative-reader-content')&&x.includes('narrative-access-denied')?x:null},'Android expired access denied',40000);
   nativeShot('retention-native-expired');mark('retention-android-expired-denied');
  }finally{
   if(emulator||process.env.MYEONGHA_STOP_REUSED_ANDROID_EMULATOR==='1'){
    const r=adbCall(['-s','emulator-5554','emu','kill'],10000);console.log('RETENTION_EMULATOR_STOP',r.status);if(emulator&&emulator.exitCode===null)emulator.kill();
    await until(()=>!/emulator-5554\s+(device|offline)/.test(adbCall(['devices']).stdout??''),'Android stopped',60000);
   }
   if(metro&&metro.exitCode===null){metro.kill();await once(metro,'exit')}
  }
  const pdfPath=route+'pdf&readingId='+wealth.readingId+'&specialtyId=wealth&target=base';
  assert.equal((await fetch('http://127.0.0.1:4179'+pdfPath,{headers:{authorization:'Bearer '+ownerBearer}})).status,410);
  assert.equal((await owned('wealth')).status,'deleted');
  assert.equal((await api('/__narrative_rehearsal/retention-test','POST',{phase:'refund'})).status,200);
  assert.equal((await fetch('http://127.0.0.1:4179'+pdfPath,{headers:{authorization:'Bearer '+ownerBearer}})).status,404);
  mark('retention-report-expired-refund-denied');
 }else if(split&&residual){
  // Only regenerate the two necessary real artifacts. The prior disposable DB is gone.
  const existing=await webChapter(wealth,'wealth.acquire');
  const readyData=await readUi('wealth',wealth);
  assert.equal(readyData.sections.length,7);
  const audit=(await api('/__narrative_rehearsal/audit')).body.data;
  assert.equal(audit.artifacts,2);assert.equal(audit.encrypted,2);assert.equal(audit.dispatches,2);assert.equal(audit.plaintext,0);
  assert.equal((await api('/__narrative_rehearsal/pause-generation','POST',{})).status,200);
  assert.equal((await api('/__narrative_rehearsal/purchase','POST',{specialtyId:'business',chapterId:null,readingId:null})).status,200);
  const business=await owned('business');assert.equal(business.status,'purchased');
  const spec={readingId:business.readingId,specialtyId:'business',target:{kind:'base'},requestIdempotencyKey:'narrative-ui:'+business.readingId+':base'};
  const submitted=await api(route+'generate','POST',spec);assert.equal(submitted.status,202);
  const queued=await owned('business');assert.equal(queued.status,'queued');assert.ok(queued.jobId);
  assert.equal((await api(route+'generate','POST',spec)).body.data.job.jobId,queued.jobId);
  mark('residual-two-real-archives-and-queued-job',{...audit,jobId:queued.jobId});
  ws.close();ws=undefined;if(browser.exitCode===null){browser.kill();await once(browser,'exit')}browser=undefined;vite.kill();
  const emu=join(process.env.LOCALAPPDATA,'Android','Sdk','emulator','emulator.exe');
  assert.ok(!/emulator-5554\s+(device|offline)/.test(adbCall(['devices']).stdout??''),'exclusive Android fixture required');
  const emulator=spawn(emu,['-avd','Medium_Phone_API_37.0','-no-snapshot-load','-no-snapshot-save','-memory','2048','-no-window','-no-audio'],{stdio:'ignore',windowsHide:true});
  try{
   await until(()=>/emulator-5554\s+device/.test(adbCall(['devices']).stdout??''),'Android transport',120000);
   await until(()=>a('shell','service','check','window').trim()==='Service window: found','Android window service',120000);
   await nativeStart();
   await screen('\uc0dd\uc131 \uc694\uccad \uc811\uc218',45000);nativeShot('residual-queued');
   const qpid=await restart('narrative?view=library');await screen('\uc0dd\uc131 \uc694\uccad \uc811\uc218',45000);
   assert.equal((await owned('business')).jobId,queued.jobId);nativeShot('residual-queued-restart');mark('residual-queued-restored',qpid);
   const claimed=await api('/__narrative_rehearsal/claim-screen-job','POST',{});assert.equal(claimed.status,200);assert.equal(claimed.body.data.jobId,queued.jobId);
   deep('narrative?view=library');await screen('\ud574\uc124 \uc0dd\uc131 \uc911',45000);
   const rpid=await restart('narrative?view=library');await screen('\ud574\uc124 \uc0dd\uc131 \uc911',45000);
   assert.equal((await owned('business')).jobId,queued.jobId);nativeShot('residual-claimed-restart');mark('residual-claimed-state-restored-without-engine',rpid);
   await nativeLocale('ja-JP');
   deep('narrative?view=catalog');nativeShot('residual-ja-catalog',await screen('\u91d1\u904b'));
   deep('narrative?view=detail&specialty=wealth');nativeShot('residual-ja-detail',await screen('\u9650\u5b9a\u7bc4\u56f2\u306e\u5bfe\u5fdc'));
   deep('narrative?view=library');nativeShot('residual-ja-library',await screen('V1.1 \xb7 \u30d7\u30ec\u30d3\u30e5\u30fc\u5c02\u7528'));
   deep(nativeReaderPath('wealth',wealth.readingId));nativeShot('residual-ja-base',await screen('narrative-reader-content'));
   deep(nativeReaderPath('wealth',existing.item.readingId,'wealth.acquire'));nativeShot('residual-ja-chapter',await screen('narrative-reader-content'));mark('residual-japanese-screen');
   await nativeLocale('ko-KR');
   const oldScale=a('shell','settings','get','system','font_scale').trim();
   try{
    a('shell','settings','put','system','font_scale','1.3');
    assert.equal(a('shell','settings','get','system','font_scale').trim(),'1.3');
    await restart(nativeReaderPath('wealth',wealth.readingId));
    await screen('narrative-reader-content',60000);
    const catalog=await screen('narrative-nav-catalog',45000);
    const controls=['narrative-nav-catalog','narrative-nav-library','narrative-nav-legacy'].map(id=>nodes(catalog).find(n=>n.includes('resource-id="'+id+'"')));
    const densityText=a('shell','wm','density'),matches=[...densityText.matchAll(/(?:Physical|Override) density:\s*(\d+)/g)];
    assert.ok(matches.length);const density=Number(matches.at(-1)[1])/160;
    const bounds=n=>{assert.ok(n&&n.includes('clickable="true"')&&/content-desc="[^"]+"/.test(n));const b=n.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);assert.ok(b);return b.slice(1).map(Number)};
    const sizes=controls.map(n=>{const [l,t,r,b]=bounds(n);assert.ok((r-l)/density>=48&&(b-t)/density>=48);return {widthDp:(r-l)/density,heightDp:(b-t)/density,top:t}});
    assert.ok(sizes[0].top<sizes[1].top&&sizes[1].top<sizes[2].top);
    nativeShot('residual-large-nav',catalog);mark('residual-font-1.3-accessible-nav-touch-order',sizes);
    await press('narrative-toc-6',20);
    const last=await screen('narrative-section-'+readyData.sections[6].id,60000);
    nativeShot('residual-large-last-section',last);mark('residual-toc-last-section-scroll');
    await press('narrative-toc-all',20);
    const first=await screen('narrative-section-'+readyData.sections[0].id,60000);
    nativeShot('residual-large-all-sections',first);mark('residual-toc-all-restored');
   }finally{if(oldScale==='null')a('shell','settings','delete','system','font_scale');else a('shell','settings','put','system','font_scale',oldScale)}
  }finally{
   const r=adbCall(['-s','emulator-5554','emu','kill'],10000);console.log('RESIDUAL_EMULATOR_STOP',r.status);if(emulator.exitCode===null)emulator.kill();
   await until(()=>!/emulator-5554\s+(device|offline)/.test(adbCall(['devices']).stdout??''),'Android stopped',60000);
   if(metro&&metro.exitCode===null){metro.kill();await once(metro,'exit')}
  }
  // Generation only resumes after the emulator has fully exited.
  assert.equal((await api('/__narrative_rehearsal/resume-generation','POST',{})).status,200);
  const completed=await readReady('business');assert.equal(completed.jobId,queued.jobId);
  const finalAudit=(await api('/__narrative_rehearsal/audit')).body.data;
  assert.equal(finalAudit.artifacts,3);assert.equal(finalAudit.encrypted,3);assert.equal(finalAudit.dispatches,3);assert.equal(finalAudit.plaintext,0);assert.equal(finalAudit.workerFailed,false);
  mark('residual-same-job-ready-after-ui',finalAudit);
 }else if(split){
  // Phase A: actual signed engine output, purchases and persisted PG archive. No emulator.
  const existing=await webChapter(wealth,'wealth.acquire');
  assert.ok(existing.data.sections.some(s=>s.state==='withheld'));
  const business=await webBase('business');
  await switchUser(process.env.MYEONGHA_REHEARSAL_OTHER_EMAIL);
  await nav('reading.html?view=detail&specialty=romance','document.querySelector("[data-testid=v11-pair-consent]")!==null');
  await click('[data-testid=v11-pair-consent]');await wait('document.querySelector("[data-testid=v11-pair-revoke]")!==null');
  const otherBearer=ownerBearer;mark('split-web-counterpart-consent');
  await switchUser(process.env.MYEONGHA_REHEARSAL_EMAIL);
  const romance=await webBase('romance');const pair=await webChapter(romance,'romance.develop',{pair:true});
  assert.equal(pair.data.artifact.scope,'pair');assert.ok(pair.data.sections.some(s=>s.perspective==='subject_to_target')&&pair.data.sections.some(s=>s.perspective==='target_to_subject'));
  const audit=(await api('/__narrative_rehearsal/audit')).body.data;
  assert.equal(audit.artifacts,5);assert.equal(audit.versioned,5);assert.equal(audit.encrypted,5);assert.equal(audit.dispatches,5);assert.equal(audit.plaintext,0);assert.equal(audit.workerFailed,false);
  mark('split-engine-and-pg-complete',audit);
  // Phase B: release our Web processes before launching Android. Same DB, grants and keys.
  ws.close();ws=undefined;if(browser.exitCode===null){browser.kill();await once(browser,'exit')}browser=undefined;vite.kill();
  const emu=join(process.env.LOCALAPPDATA,'Android','Sdk','emulator','emulator.exe');
  assert.ok(!/emulator-5554\s+(device|offline)/.test(adbCall(['devices']).stdout??''),'exclusive Android fixture required');
  const emulator=spawn(emu,['-avd','Medium_Phone_API_37.0','-no-snapshot-load','-no-snapshot-save','-memory','2048','-no-window','-no-audio'],{stdio:'ignore',windowsHide:true});
  try{
   await until(()=>/emulator-5554\s+device/.test(adbCall(['devices']).stdout??''),'Android transport',120000);
   await until(()=>a('shell','service','check','window').trim()==='Service window: found','Android window service',120000);
   await nativeStart();
   await openNativeReader('narrative-read-wealth-base');nativeShot('split-base');mark('split-native-base-read');
   const pid=await restart('narrative?view=library');await openNativeReader('narrative-read-wealth-base');nativeShot('split-restart-base');mark('split-native-restart-session-reader',pid);
   deep(nativeReaderPath('wealth',existing.item.readingId,'wealth.acquire'));await screen('narrative-reader-content',60000);nativeShot('split-chapter');mark('split-native-chapter-read');
   deep(nativeReaderPath('business',business.readingId));await screen('narrative-reader-content',60000);nativeShot('split-business');mark('split-native-business-read');
   deep(nativeReaderPath('romance',pair.item.readingId,'romance.develop'));await screen('narrative-reader-content',60000);
   nativeShot('split-pair-forward',await screen('\ubcf8\uc778 \u2192 \uc0c1\ub300\ubc29',45000));
   nativeShot('split-pair-reverse',await screen('\uc0c1\ub300\ubc29 \u2192 \ubcf8\uc778',45000));mark('split-native-pair-directional-labels');
   const pairPid=await restart(nativeReaderPath('romance',pair.item.readingId,'romance.develop'));await screen('narrative-reader-content',60000);nativeShot('split-pair-restart');mark('split-native-pair-restart',pairPid);
   for(const [locale,name,preview,limited] of [
    ['ko-KR','\uc7ac\ubb3c\uc6b4','V1.1 \xb7 \ubbf8\ub9ac\ubcf4\uae30 \uc804\uc6a9','\uc81c\ud55c \ubc94\uc704 \uc9c0\uc6d0'],
    ['en-US','Wealth','V1.1 \xb7 Preview only','Bounded support'],
    ['ja-JP','\u91d1\u904b','V1.1 \xb7 \u30d7\u30ec\u30d3\u30e5\u30fc\u5c02\u7528','\u9650\u5b9a\u7bc4\u56f2\u306e\u5bfe\u5fdc'],
    ['zh-TW','\u8ca1\u904b','V1.1 \xb7 \u50c5\u4f9b\u9810\u89bd','\u9650\u5b9a\u7bc4\u570d\u652f\u63f4'],
    ['zh-CN','\u8d22\u8fd0','V1.1 \xb7 \u4ec5\u4f9b\u9884\u89c8','\u9650\u5b9a\u8303\u56f4\u652f\u6301']]){
    try{await nativeLocale(locale);deep('narrative?view=catalog');nativeShot('split-'+locale+'-catalog',await screen(name));deep('narrative?view=detail&specialty=wealth');nativeShot('split-'+locale+'-detail',await screen(limited));deep('narrative?view=library');nativeShot('split-'+locale+'-library',await screen(preview));deep(nativeReaderPath('wealth',wealth.readingId));nativeShot('split-'+locale+'-base',await screen('narrative-reader-content'));deep(nativeReaderPath('wealth',existing.item.readingId,'wealth.acquire'));nativeShot('split-'+locale+'-chapter',await screen('narrative-reader-content'));mark('split-native-locale-'+locale)}catch(e){nativeError=nativeError??e.message;console.error('SPLIT_NATIVE_LOCALE_FAIL',locale,e.message)}
   }
   await nativeLocale('ko-KR');
   const pairRoute=route+'reader&readingId='+pair.item.readingId+'&specialtyId=romance&target=chapter&chapterId=romance.develop';
   const deny=await fetch('http://127.0.0.1:4179'+pairRoute,{headers:{authorization:'Bearer '+otherBearer}});assert.equal(deny.status,404);mark('split-api-other-denied');
   const rev=await fetch('http://127.0.0.1:4179/__narrative_rehearsal/pair-revoke',{method:'POST',headers:{authorization:'Bearer '+otherBearer,'content-type':'application/json'},body:'{}'});assert.equal(rev.status,200);
   assert.equal((await api(pairRoute)).status,404);deep(nativeReaderPath('romance',pair.item.readingId,'romance.develop'));await screen('\uc5f4\ub78c \uad8c\ud55c\uc744 \ud655\uc778\ud560 \uc218 \uc5c6\uc2b5\ub2c8\ub2e4.',60000);assert.ok(!dump().includes('narrative-reader-content'));nativeShot('split-pair-revoked');mark('split-native-pair-revoked');
   assert.equal((await api('/__narrative_rehearsal/cancel-chapter','POST',{})).status,200);await restart(nativeReaderPath('wealth',existing.item.readingId,'wealth.acquire'));await screen('\uc5f4\ub78c \uad8c\ud55c\uc744 \ud655\uc778\ud560 \uc218 \uc5c6\uc2b5\ub2c8\ub2e4.',60000);assert.ok(!dump().includes('narrative-reader-content'));nativeShot('split-chapter-revoked');mark('split-native-chapter-revoked');
   assert.equal((await api('/__narrative_rehearsal/erase','POST',{})).status,200);await restart(nativeReaderPath('wealth',wealth.readingId));await screen('\ub85c\uadf8\uc778\uc774 \ud544\uc694\ud569\ub2c8\ub2e4.',60000);nativeShot('split-erased');mark('split-native-erasure-denied');
   if(nativeError)throw Error(nativeError);
  }finally{const r=adbCall(['-s','emulator-5554','emu','kill'],10000);console.log('SPLIT_EMULATOR_STOP',r.status);if(emulator.exitCode===null)emulator.kill()}
 }else{
 let business=null;
 try{
  await nativeStart();
  if(!focused){
  await openNativeReader('narrative-read-wealth-base');nativeShot('03-cross-platform-base-reader');mark('native-cross-read-base');
  await press('narrative-rehearsal-buy-wealth.acquire',16);
  await press('narrative-chapter-wealth.acquire',16);
  await press('narrative-generate-wealth-wealth.acquire',8);
  const chapter=await readReady('wealth','wealth.acquire');
  await screen('narrative-reader-content',90000);nativeShot('04-native-chapter-reader');mark('native-chapter-purchase-generation-reader');
  await readUi('wealth',chapter,'wealth.acquire');await shot('web-cross-read-native-chapter');mark('web-cross-read-native-chapter');
  deep('narrative?view=catalog');await press('narrative-specialty-business',8);await screen('\uc800\uc7a5\ub41c \ucd9c\uc0dd \uc815\ubcf4 \ud655\uc778 \uc644\ub8cc');nativeShot('05-native-birth');mark('native-birth-confirmed');
  await press('narrative-rehearsal-buy-business',8);
  await until(()=>owned('business'),'native purchase');nativeShot('05-native-purchase');mark('native-verified-purchase');
  const purchasePid=await restart('narrative?view=library');await press('narrative-generate-business-base',12);mark('native-restart-purchased',purchasePid);
  const running=await until(async()=>{const i=await owned('business');return i&&['queued','generating'].includes(i.status)?i:null},'native active job',15000);
  const pid=await restart('narrative?view=library');const resumed=await until(async()=>{const i=await owned('business');return i?.jobId===running.jobId?i:null},'same persisted job');assert.equal(resumed.jobId,running.jobId);mark('native-restart-during-generation',{...pid,status:resumed.status});
  business=await readReady('business');await openNativeReader('narrative-read-business-base');nativeShot('06-native-generated-reader');mark('native-purchase-generate-read');
  await readUi('business',business);await shot('web-cross-read-native-base');mark('web-cross-read-native-base');
  const readyPid=await restart('narrative?view=library');await openNativeReader('narrative-read-business-base');nativeShot('07-relaunch-library');mark('native-relaunch',readyPid);
  }
 }catch(e){nativeError=e.message;console.error('NATIVE_REHEARSAL_FAILED',nativeError);try{nativeShot('failure-native')}catch{}}
 const existing=await webChapter(wealth,'wealth.acquire');
 assert.ok(existing.data.sections.some(s=>s.state==='withheld'),'withheld fixture');mark('normal-withheld-state');
 if(!focused){const bounded=await webChapter(wealth,'wealth.invest');mark('bounded-chapter-verified');
 const career=await webBase('career');await webChapter(career,'career.aptitude');mark('new-independent-chapter-verified');}
 // Counterpart must accept while authenticated as the other synthetic member.
 await switchUser(process.env.MYEONGHA_REHEARSAL_OTHER_EMAIL);
 await nav('reading.html?view=detail&specialty=romance','document.querySelector("[data-testid=v11-pair-consent]")!==null');
 await shot('web-counterpart-invitation');
 if(!nativeError){
  try{
   await nativeLoginAs(process.env.MYEONGHA_REHEARSAL_OTHER_EMAIL);
   deep('narrative?view=detail&specialty=romance');await screen('v11-pair-consent',60000);nativeShot('10-pair-invitation');
   await press('v11-pair-consent',16);await screen('v11-pair-revoke',60000);nativeShot('11-pair-consent');mark('native-counterpart-explicit-consent');
   await nav('reading.html?view=detail&specialty=romance','document.querySelector("[data-testid=v11-pair-revoke]")!==null');
  }catch(e){nativeError=e.message;console.error('NATIVE_PAIR_CONSENT_FAILED',nativeError)}
 }
 if(nativeError&&await evaluate('!!document.querySelector("[data-testid=v11-pair-consent]")'))await click('[data-testid=v11-pair-consent]');
 await wait('document.querySelector("[data-testid=v11-pair-revoke]")!==null');await shot('web-counterpart-consented');mark('counterpart-explicit-consent');
 const otherBearer=ownerBearer;
 await switchUser(process.env.MYEONGHA_REHEARSAL_EMAIL);
 const romance=await webBase('romance');
 if(!nativeError){
  try{
   await nativeLoginAs(process.env.MYEONGHA_REHEARSAL_EMAIL);
   deep(nativeReaderPath('romance',romance.readingId));await screen('v11-pair-purchase',60000);nativeShot('12-pair-choice');
   await press('v11-pair-purchase',20);await until(()=>owned('romance','romance.develop'),'native pair purchase');
   await press('narrative-chapter-romance.develop',20);await press('narrative-generate-romance-romance.develop',12);
   const pairItem=await readReady('romance','romance.develop');
   await screen('narrative-reader-content',90000);nativeShot('13-pair-reader');
   const forwardXml=await screen('\ubcf8\uc778 \u2192 \uc0c1\ub300\ubc29',45000);nativeShot('14-pair-forward',forwardXml);
   const reverseXml=await screen('\uc0c1\ub300\ubc29 \u2192 \ubcf8\uc778',45000);nativeShot('15-pair-reverse',reverseXml);
   mark('native-pair-purchase-generate-read',{jobId:pairItem.jobId});
  }catch(e){nativeError=e.message;console.error('NATIVE_PAIR_REHEARSAL_FAILED',nativeError);try{nativeShot('failure-native-pair')}catch{}}
 }
 const pair=await webChapter(romance,'romance.develop',{pair:true});assert.equal(pair.data.artifact.scope,'pair');
 assert.ok(pair.data.sections.some(s=>s.perspective==='subject_to_target')&&pair.data.sections.some(s=>s.perspective==='target_to_subject'));mark('pair-directional-reader');
 if(nativeActive){
  for(const [locale,name,preview,limited] of [
   ['ko-KR','\uc7ac\ubb3c\uc6b4','V1.1 \xb7 \ubbf8\ub9ac\ubcf4\uae30 \uc804\uc6a9','\uc81c\ud55c \ubc94\uc704 \uc9c0\uc6d0'],
   ['en-US','Wealth','V1.1 \xb7 Preview only','Bounded support'],
   ['ja-JP','\u91d1\u904b','V1.1 \xb7 \u30d7\u30ec\u30d3\u30e5\u30fc\u5c02\u7528','\u9650\u5b9a\u7bc4\u56f2\u306e\u5bfe\u5fdc'],
   ['zh-TW','\u8ca1\u904b','V1.1 \xb7 \u50c5\u4f9b\u9810\u89bd','\u9650\u5b9a\u7bc4\u570d\u652f\u63f4'],
   ['zh-CN','\u8d22\u8fd0','V1.1 \xb7 \u4ec5\u4f9b\u9884\u89c8','\u9650\u5b9a\u8303\u56f4\u652f\u6301']]){
   try{
    await nativeLocale(locale);
    deep('narrative?view=catalog');await screen('narrative-specialty-wealth');const catalogXml=await screen(name);nativeShot('locale-'+locale+'-catalog',catalogXml);
    deep('narrative?view=detail&specialty=wealth');const detailXml=await screen(limited,45000);nativeShot('locale-'+locale+'-detail-limit',detailXml);
    deep('narrative?view=library');const libraryXml=await screen(preview,45000);nativeShot('locale-'+locale+'-library',libraryXml);
    deep(nativeReaderPath('wealth',wealth.readingId));const baseXml=await screen('narrative-reader-content',45000);nativeShot('locale-'+locale+'-base',baseXml);
    deep(nativeReaderPath('wealth',existing.item.readingId,'wealth.acquire'));const chapterXml=await screen('narrative-reader-content',45000);nativeShot('locale-'+locale+'-chapter',chapterXml);
    mark('native-locale-screens-'+locale);
   }catch(e){console.error('NATIVE_LOCALE_FAILED',locale,e.message);nativeError=nativeError??e.message;try{nativeShot('failure-locale-'+locale)}catch{}}
  }
  try{await nativeLocale('ko-KR')}catch(e){nativeError=nativeError??e.message}
  try{
   deep(nativeReaderPath('wealth',wealth.readingId));await screen('narrative-reader-content',60000);
   const toc=await screen('narrative-toc-0',60000);
   const node=nodes(toc).find(n=>n.includes('resource-id="narrative-toc-0"'));assert.ok(node);
   const bounds=node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
   const densities=[...a('shell','wm','density').matchAll(/(?:Physical|Override) density: (\d+)/g)];
   const density=Number(densities.at(-1)?.[1]??160);
   const height=(Number(bounds[4])-Number(bounds[2]))*160/density;
   assert.ok(height>=44&&node.includes('clickable="true"'));mark('native-toc-touch-accessibility',{heightDp:height,buttonClass:node.match(/class="([^"]+)"/)?.[1]});
   await press('narrative-toc-0',12);nativeShot('accessibility-toc-selected');mark('native-toc-selected');
   await press('narrative-toc-all',12);swipe('down');nativeShot('accessibility-reader-scroll');mark('native-reader-scroll');
   const priorFont=a('shell','settings','get','system','font_scale').trim();
   try{
    a('shell','settings','put','system','font_scale','1.5');await sleep(2000);deep(nativeReaderPath('wealth',wealth.readingId));
    await screen('narrative-reader-content',60000);nativeShot('accessibility-font-150');mark('native-font-scale-150',{setting:a('shell','settings','get','system','font_scale').trim()});
   }finally{if(priorFont==='null')a('shell','settings','delete','system','font_scale');else a('shell','settings','put','system','font_scale',priorFont)}
   const screenReader=a('shell','pm','list','packages','com.google.android.marvin.talkback').trim();mark('native-screen-reader-availability',{installed:screenReader.includes('com.google.android.marvin.talkback'),executed:false});
  }catch(e){console.error('NATIVE_ACCESSIBILITY_FAILED',e.message);nativeError=nativeError??e.message}
 }
 const localeReader=readerPath('romance',pair.item.readingId,'romance.develop');
 for(const [locale,label] of [['ko-KR','V1.1 \xb7 \ubbf8\ub9ac\ubcf4\uae30 \uc804\uc6a9'],['en-US','V1.1 \xb7 Preview only'],['ja-JP','V1.1 \xb7 \u30d7\u30ec\u30d3\u30e5\u30fc\u5c02\u7528'],['zh-TW','V1.1 \xb7 \u50c5\u4f9b\u9810\u89bd'],['zh-CN','V1.1 \xb7 \u4ec5\u4f9b\u9884\u89c8']]){
  await evaluate('localStorage.setItem("myeongha.ui.locale.v1",'+JSON.stringify(locale)+');true');
  await nav(localeReader,'document.querySelector(".official-report-view")!==null && document.querySelector(".product-page main").innerText.includes('+JSON.stringify(label)+')');
  await shot('web-v11-locale-'+locale);mark('web-v11-locale-'+locale);
 }
 await evaluate('localStorage.setItem("myeongha.ui.locale.v1","ko-KR");true');await nav(localeReader,'document.querySelector(".official-report-view")!==null');
 const access=await evaluate('(()=>{const a=[...document.querySelectorAll(".official-report-view nav a")];return {targets:a.length,minimum:Math.min(...a.map(x=>x.getBoundingClientRect().height)),linked:a.every(x=>!!document.querySelector(x.hash)),named:a.every(x=>x.innerText.trim().length>0)}})()');assert.ok(access.targets>=3&&access.minimum>=44&&access.linked&&access.named);mark('web-reader-toc-targets',access);

 // Actual locale and responsive layout evidence. Narrative body remains Korean.
 const contrast=await evaluate(String.raw`(()=>{const rgb=s=>{const m=s.match(/[\d.]+/g);return m?m.map(Number):null};const L=c=>c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);const rows=[];for(const el of document.querySelectorAll('.product-page main h1,.product-page main h2,.product-page main h3,.product-page main p,.product-page main a,.product-page main button')){if(!el.getClientRects().length||el.disabled||!el.textContent.trim())continue;const style=getComputedStyle(el);const fg=rgb(style.color);let bg=null;for(let n=el;n;n=n.parentElement){const v=rgb(getComputedStyle(n).backgroundColor);if(v&&(v.length===3||v[3]===1)){bg=v;break}}if(!fg||!bg)continue;const x=L(fg),y=L(bg);rows.push({tag:el.tagName,text:el.textContent.trim().slice(0,80),ratio:(Math.max(x,y)+.05)/(Math.min(x,y)+.05)})}return {checked:rows.length,minimum:Math.min(...rows.map(x=>x.ratio)),below45:rows.filter(x=>x.ratio<4.5)}})()`);
 writeFileSync(join(dir,'web-computed-contrast.json'),JSON.stringify(contrast,null,2));mark('web-computed-contrast',contrast);
 const originalLocale=await evaluate('document.documentElement.lang');console.log('ORIGINAL_LOCALE',originalLocale);
 await cdp('Emulation.setDeviceMetricsOverride',{width:360,height:780,deviceScaleFactor:1,mobile:true});
 assert.equal(await evaluate('document.documentElement.scrollWidth<=window.innerWidth+1'),true);await shot('web-pair-narrow');
 await cdp('Emulation.setPageScaleFactor',{pageScaleFactor:1.5});await shot('web-pair-enlarged');await cdp('Emulation.setPageScaleFactor',{pageScaleFactor:1});
 await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
 await evaluate('document.querySelector(".official-report-view nav a").focus();true');await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
 assert.ok(await evaluate('document.activeElement!==document.body'));const focus=await evaluate('({tag:document.activeElement.tagName,outline:getComputedStyle(document.activeElement).outlineStyle,width:getComputedStyle(document.activeElement).outlineWidth})');await shot('web-keyboard-focus');mark('web-narrow-keyboard-scale',focus);
 // Different authenticated session cannot access the pair.
 const denied=await fetch('http://127.0.0.1:4179'+route+'reader&readingId='+pair.item.readingId+'&specialtyId=romance&target=chapter&chapterId=romance.develop',{headers:{authorization:'Bearer '+otherBearer}});assert.equal(denied.status,404);
 const rev=await fetch('http://127.0.0.1:4179/__narrative_rehearsal/pair-revoke',{method:'POST',headers:{authorization:'Bearer '+otherBearer,'content-type':'application/json'},body:'{}'});assert.equal(rev.status,200);
 await wait('document.querySelector(".official-report-view")===null',25000);await shot('web-pair-revoked-open-reader');mark('pair-other-denied-revoke-open-reader');
 if(nativeActive){
  try{deep(nativeReaderPath('romance',pair.item.readingId,'romance.develop'));await screen('\uc5f4\ub78c \uad8c\ud55c\uc744 \ud655\uc778\ud560 \uc218 \uc5c6\uc2b5\ub2c8\ub2e4.',60000);assert.ok(!dump().includes('narrative-reader-content'));nativeShot('16-pair-revoked');mark('native-pair-revoked')}
  catch(e){nativeError=nativeError??e.message;console.error('NATIVE_PAIR_REVOKE_FAILED',e.message)}
 }

 await nav(readerPath('wealth',wealth.readingId,'wealth.accumulate'),'document.querySelector(".product-page main [role=alert]")!==null');assert.equal(await evaluate('document.querySelector(".official-report-view")===null'),true);mark('unowned-chapter-blocked');
 const audit=(await api('/__narrative_rehearsal/audit')).body.data;assert.equal(audit.dispatches,audit.artifacts);assert.equal(audit.encrypted,audit.artifacts);assert.equal(audit.plaintext,0);assert.equal(audit.versioned,audit.artifacts);assert.ok(audit.versioned>0);assert.equal(audit.workerFailed,false);mark('real-encrypted-storage-and-dispatch-count',audit);
 await readUi('wealth',existing.item,'wealth.acquire');
 assert.equal((await api('/__narrative_rehearsal/cancel-chapter','POST',{})).status,200);
 await wait('document.querySelector(".official-report-view")===null',25000);await shot('web-chapter-revoked-open-reader');mark('web-open-reader-refund');
 if(nativeActive){
  try{
   await restart('narrative?view=reader&specialty=wealth&reading='+wealth.readingId+'&chapter=wealth.acquire');const xml=await screen('\uc5f4\ub78c \uad8c\ud55c\uc744 \ud655\uc778\ud560 \uc218 \uc5c6\uc2b5\ub2c8\ub2e4.',60000);assert.ok(!xml.includes('narrative-reader-content'));nativeShot('08-revoked');mark('native-revoked');
  }catch(e){nativeError=e.message;console.error('NATIVE_REVOKE_FAILED',nativeError);try{nativeShot('failure-native-revoke')}catch{}}
 }
 await switchUser(process.env.MYEONGHA_REHEARSAL_OTHER_EMAIL);await nav(readerPath('wealth',wealth.readingId),'document.querySelector(".product-page main [role=alert]")!==null');assert.equal(await evaluate('document.querySelector(".official-report-view")===null'),true);await shot('web-other-account-denied');mark('web-other-account-denied');
 await switchUser(process.env.MYEONGHA_REHEARSAL_EMAIL);await readUi('wealth',wealth);
 assert.equal((await api('/__narrative_rehearsal/erase','POST',{})).status,200);
 assert.equal((await api(route+'reader&readingId='+wealth.readingId+'&specialtyId=wealth&target=base')).status,401);await wait('document.querySelector(".official-report-view")===null',25000);await shot('web-erasure-open-reader');mark('web-erasure-denied');
 if(nativeActive){
  try{await restart('narrative?view=reader&specialty=wealth&reading='+wealth.readingId);await screen('\ub85c\uadf8\uc778\uc774 \ud544\uc694\ud569\ub2c8\ub2e4.',60000);nativeShot('09-erased-account');mark('native-erasure-denied')}catch(e){nativeError=e.message;console.error('NATIVE_ERASURE_FAILED',nativeError)}
 }
 if(nativeError)throw Error('Native: '+nativeError);
 }
 }
}catch(e){if(ws){try{await shot('failure-web');console.log('FAILURE_PAGE',await evaluate('document.body.innerText.slice(0,1800)'))}catch{}}throw e;}finally{
 if(ws)ws.close();if(browser)browser.kill();vite.kill();if(metro)metro.kill();try{rmSync(temp,{recursive:true,force:true})}catch{}writeFileSync(join(dir,'live-ui-db-result.json'),JSON.stringify({steps,shots,nativeError},null,2));
}

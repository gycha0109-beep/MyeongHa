import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,readFileSync,existsSync,rmSync,mkdirSync,readdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createServer as createViteServer} from 'vite';
import assert from 'node:assert/strict';

type Route=(request:Request)=>Promise<Response|null>;
export async function withTemporalBrowserV1(route:Route,session:{accessToken:string;expiresAt:string;user:{id:string;email:string}},operation:(browser:{
 origin:string;navigate:(path:string)=>Promise<void>;wait:(expression:string)=>Promise<void>;evaluate:(expression:string)=>Promise<any>;download:(name:string)=>Promise<Buffer>;
})=>Promise<void>){
 if(process.env.MYEONGHA_TEMPORAL_SIGNED!=='explicit-local-only')throw Error('TEMPORAL_BROWSER_ISOLATED_ONLY');
 const root=mkdtempSync(join(tmpdir(),'myeongha-temporal-browser-')),downloads=join(root,'downloads');mkdirSync(downloads);
 let origin='',socket:WebSocket|undefined,child:ReturnType<typeof spawn>|undefined;
 const vite=await createViteServer({configFile:resolve('apps/web/vite.config.ts'),server:{host:'127.0.0.1',port:0,strictPort:true,open:false},plugins:[{name:'temporal-isolated-api',configureServer(server){
  server.middlewares.use(async(req,res,next)=>{
   if(!req.url?.startsWith('/api/'))return next();
   try{
    if(!origin)throw Error('NO_ORIGIN');
    const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(v!==undefined)headers.set(k,Array.isArray(v)?v.join(', '):v);
    const request=new Request(origin+req.url,{method:req.method??"GET",headers});
    const response=await route(request)??new Response(null,{status:404});
    res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
   }catch{res.writeHead(503);res.end()}
  });
 }}]});
 const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
 async function until<T>(fn:()=>T|Promise<T>,desc:string,ms=20000):Promise<NonNullable<T>>{
  const end=Date.now()+ms;let error:unknown;
  do{try{const r=await fn();if(r)return r as NonNullable<T>}catch(e){error=e}await sleep(200)}while(Date.now()<end);
  throw Error('TEMPORAL_BROWSER_TIMEOUT '+desc+' '+String(error??''));
 }
 const pending=new Map<number,{resolve:(v:any)=>void;reject:(e:unknown)=>void}>();let seq=0;
 const cdp=(method:string,params:Record<string,unknown>={})=>new Promise<any>((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket!.send(JSON.stringify({id,method,params}))});
 const evaluate=async(expression:string)=>{const v=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(v.exceptionDetails)throw Error(JSON.stringify(v.exceptionDetails));return v.result.value};
 const wait=async(expression:string)=>{try{await until(()=>evaluate(expression),expression)}catch(e){const details=await evaluate('({path:location.pathname,state:document.body.dataset.readingRouteState,text:document.body.innerText.slice(0,1000)})');console.log('TEMPORAL_UI_DIAG',JSON.stringify(details));throw e}};
 try{
  await vite.listen();const addr=vite.httpServer?.address();if(!addr||typeof addr==='string'||addr.address!=='127.0.0.1')throw Error('TEMPORAL_BROWSER_NOT_LOOPBACK');
  origin='http://127.0.0.1:'+addr.port;
  mkdirSync(join(root,'profile','Default'),{recursive:true});writeFileSync(join(root,'profile','Default','Preferences'),JSON.stringify({profile:{default_content_setting_values:{automatic_downloads:1}}}));
  child=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--disable-background-networking','--disable-sync','--no-first-run','--no-default-browser-check','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--remote-debugging-port=0','--user-data-dir='+join(root,'profile'),'about:blank'],{stdio:'ignore'});
  const port=await until(()=>{const f=join(root,'profile','DevToolsActivePort');return existsSync(f)?readFileSync(f,'utf8').split(/\r?\n/)[0]:null},'Chrome');
  const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json() as {type:string;webSocketDebuggerUrl:string}[];
  socket=new WebSocket(tabs.find(t=>t.type==='page')!.webSocketDebuggerUrl);await once(socket,'open');
  socket.addEventListener('message',event=>{const m=JSON.parse(String(event.data)),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}});
  await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:'if(location.origin==='+JSON.stringify(origin)+' && !sessionStorage.getItem("temporalFixtureSeeded")){localStorage.setItem("myeongha.memberSession.v1",'+JSON.stringify(JSON.stringify(session))+');sessionStorage.setItem("temporalFixtureSeeded","1")}'}); 
  const navigate=async(path:string)=>{const url=origin+'/'+path;await cdp('Page.navigate',{url});await wait('location.href.split("#")[0]==='+JSON.stringify(url)+'&&document.readyState!=="loading"')};
  const download=async(name:string)=>{
   const target=mkdtempSync(join(downloads,'file-'));await cdp('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:target});
   await wait('!!document.querySelector("[data-temporal-pdf]")&&!document.querySelector("[data-temporal-pdf]").disabled');
   await cdp('Runtime.evaluate',{expression:'document.querySelector("[data-temporal-pdf]").click();true',userGesture:true,returnByValue:true});
   const path=await until(()=>{const found=readdirSync(target).find(f=>f.startsWith(name)&&f.endsWith('.pdf'));return found?join(target,found):null},'PDF saved').catch(async e=>{console.log('TEMPORAL_DOWNLOAD_DIAG',JSON.stringify({files:readdirSync(target),page:await evaluate('({url:location.pathname,notice:document.body.innerText.slice(-1000),disabled:document.querySelector("[data-temporal-pdf]")?.disabled})')}));throw e});
   const bytes=readFileSync(path);assert.equal(bytes.subarray(0,5).toString(),'%PDF-');return bytes;
  };
  await operation({origin,navigate,wait,evaluate,download});
 }finally{
  socket?.close();if(child?.pid)spawnSync('taskkill.exe',['/pid',String(child.pid),'/t','/f'],{stdio:'ignore',timeout:10000});
  await vite.close();for(let i=0;i<3;i++){try{rmSync(root,{recursive:true,force:true});break}catch{await sleep(500)}}
 }
}

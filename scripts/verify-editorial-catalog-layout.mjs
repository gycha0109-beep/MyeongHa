import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createReadStream,statSync,mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {resolve,extname,join,sep} from 'node:path';
import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';

const root=resolve('public'), output=resolve('artifacts/editorial-layout');
mkdirSync(output,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.json':'application/json'};
const server=createServer((req,res)=>{
 try{
  const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(!p.startsWith(root+sep)||!statSync(p).isFile()){res.writeHead(404).end();return}
  res.writeHead(200,{'content-type':types[extname(p)]??'application/octet-stream','cache-control':'no-store'});
  createReadStream(p).pipe(res);
 }catch{res.writeHead(404).end()}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const profile=mkdtempSync(join(tmpdir(),'editorial-layout-'));
const browser=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
let ws;
const delay=ms=>new Promise(ok=>setTimeout(ok,ms));
const wait=async(fn)=>{for(let i=0;i<100;i++){try{const x=await fn();if(x)return x}catch{}await delay(200)}throw Error('EDITORIAL_BROWSER_TIMEOUT')};
try{
 const {readFileSync}=await import('node:fs');
 const port=await wait(()=>Number(readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]));
 const page=await wait(async()=> (await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(p=>p.type==='page'));
 ws=new WebSocket(page.webSocketDebuggerUrl);
 await new Promise((ok,fail)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',fail,{once:true})});
 let id=0;const pending=new Map();
 ws.addEventListener('message',event=>{const m=JSON.parse(event.data);const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result)}});
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
 const evaluate=async expression=>{const x=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(x.exceptionDetails)throw Error(JSON.stringify(x.exceptionDetails));return x.result.value};
 const screenshot=async name=>{const s=await cdp('Page.captureScreenshot',{format:'png'});writeFileSync(join(output,name+'.png'),Buffer.from(s.data,'base64'))};
 await cdp('Page.enable');
 for(const [width,height,mobile,baseCols,independentCols] of [[1200,1000,false,3,4],[390,844,true,1,1]]){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
  await cdp('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/reading.html'});
  await wait(()=>evaluate('document.querySelectorAll(".editorial-product-grid > .saju-editorial-card").length===13'));
  // Only reveal the already mounted catalog. No purchase, network authority, or birth-data fixture.
  await evaluate(`(()=>{document.documentElement.dataset.theme='dark';document.querySelector('#saju-hub').hidden=false;document.querySelector('#saju-empty').hidden=true;document.querySelector('#saju-design-products-title').scrollIntoView();return true})()`);
  await delay(250);
  const result=await evaluate(`(()=>{const grids=[...document.querySelectorAll('.editorial-product-grid')];return grids.map(g=>{const cards=[...g.children].map(c=>c.getBoundingClientRect());return {columns:new Set(cards.map(c=>Math.round(c.x))).size,overflow:cards.some(c=>c.right>g.getBoundingClientRect().right+1),count:cards.length,cardWidth:cards[0].width,gridWidth:g.getBoundingClientRect().width}})})()`);
  assert.deepEqual(result.map(x=>x.columns),[baseCols,independentCols],JSON.stringify(result));assert.deepEqual(result.map(x=>x.count),[9,4]);assert.ok(result.every(x=>!x.overflow&&x.cardWidth>0));
  await screenshot('catalog-'+width);
  await evaluate('document.querySelector("[data-editorial-product=\\"wealth.base\\"] .editorial-card-action").click()');
  const detail=await evaluate(`(()=>{const d=document.querySelector('dialog[open]');return {open:!!d,additions:d?.querySelector('.editorial-detail-addons')?.open,outline:d?.querySelector('.editorial-detail-outline')?.open,rows:d?.querySelectorAll('.editorial-addon').length,disabled:d?.querySelector('.editorial-detail-purchase button').disabled}})()`);
  assert.deepEqual(detail,{open:true,additions:true,outline:true,rows:4,disabled:true});
  await screenshot('wealth-detail-'+width);
  await evaluate('document.querySelector("dialog[open] .editorial-close").click()');
  assert.equal(await evaluate('document.querySelectorAll("dialog[open]").length'),0);
  console.log('EDITORIAL_LAYOUT_PASS',width,JSON.stringify(result));
 }
}finally{ws?.close();browser.kill();server.close();await delay(250);try{rmSync(profile,{recursive:true,force:true})}catch{}}

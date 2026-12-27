import {readFileSync} from 'node:fs';
import {findReaderPresentation} from '../apps/web/reader-presentation-catalog.js';
import {describe,it,expect,vi} from 'vitest';
import {snapshot,getContext} from '../workers/free-chat-engine-pinned.mjs';
import {createFreeChatResponder,FREE_CHAT_CHARACTERS,FREE_CHAT_MODEL} from '../workers/free-chat-responder.mjs';
import {verifyChatChartV1,tryHandleFreeChatV1} from '../workers/cloudflare-free-chat.mjs';
const chart=snapshot({date:'1989-07-17',time:'03:25',calendar:'solar',sex:'male',leap:false});
function model(content:string){return Response.json({model:FREE_CHAT_MODEL,choices:[{finish_reason:'stop',message:{content}}],usage:{prompt_tokens:10,completion_tokens:10}})}
describe('Standalone production chat',()=>{
 it('preserves exact tested engine and rejects mismatched live authority',()=>{
  expect(chart.calculationHash).toBe('e903a055b66389f5bba707b45cd4d421633a61d27ce0e879b3ace97e87a2acaf');
  expect(verifyChatChartV1(chart,{snapshot:chart})).toBe(true);
  expect(()=>verifyChatChartV1(chart,{snapshot:{...chart,calculationHash:'different'}})).toThrow('CALCULATION_MISMATCH');
 });
 it('gets actual month and annual evidence, including upcoming 1–3 months',async()=>{
  const context=await getContext(chart,{domains:['career','relationship'],scope:'monthly',year:2027,month:1,rangeMonths:[1,2,3]});
  expect(context.records).toHaveLength(2);expect(context.records[0]).toHaveProperty('month2');expect(context.records[0]).toHaveProperty('month3');expect(context.year).toBe(2027);
 });
 it('selects all 9 official characters and does not request astrology for conversation',async()=>{
  expect(FREE_CHAT_CHARACTERS).toHaveLength(9);
  for(const c of FREE_CHAT_CHARACTERS){
   const fetcher=vi.fn().mockResolvedValueOnce(model('{"mode":"conversation","followup":false}')).mockResolvedValueOnce(model('반가워요.'));
   const getSource=vi.fn();
   const r=await createFreeChatResponder({key:' sk-or-fixture-123456789 '+String.fromCharCode(10),fetchImpl:fetcher})({character:c,text:'안녕',history:[],getSource});
   expect(r.engineHash).toBe(null);expect(r.answer).toBe('반가워요.');expect(getSource).not.toHaveBeenCalled();
   const body=JSON.parse(fetcher.mock.calls[1][1].body);
   expect(fetcher.mock.calls[1][1].headers.Authorization).toBe('Bearer sk-or-fixture-123456789');expect(body.model).toBe(FREE_CHAT_MODEL);expect(body.provider).toMatchObject({data_collection:'deny',zdr:true});expect(body.messages.at(-1).content).toBe('안녕');
  }
 });
 it('personal question uses deterministic context and excludes internal chart hash from model',async()=>{
  const fetcher=vi.fn().mockResolvedValueOnce(model('{"mode":"saju","followup":false,"contextTurns":0,"domains":["career"],"scope":"monthly","year":2027,"month":1}')).mockResolvedValueOnce(model('처음에는 새 사람과 호흡을 천천히 맞춰 보세요.'));
  const getSource=vi.fn(route=>getContext(chart,route));
  const r=await createFreeChatResponder({key:' sk-or-fixture-123456789 '+String.fromCharCode(10),fetchImpl:fetcher})({character:'doyoon',text:'내년 1월 이직이 괜찮을까요?',history:[],getSource});
  expect(r.engineHash).toBe(chart.calculationHash);expect(getSource).toHaveBeenCalledOnce();expect(fetcher.mock.calls[1][1].body).not.toContain(chart.calculationHash);
 });
 it('does not return a partial, filtered or non-DeepSeek provider answer',async()=>{
  const fetcher=vi.fn().mockResolvedValueOnce(Response.json({model:FREE_CHAT_MODEL,choices:[{finish_reason:'length',message:{content:'partial'}}]}));
  await expect(createFreeChatResponder({key:' sk-or-fixture-123456789 '+String.fromCharCode(10),fetchImpl:fetcher})({character:'yeoul',text:'안녕',history:[],getSource:vi.fn()})).rejects.toThrow();
 });
 it('keeps current product portraits and maps legacy Doyoon key through shared catalog',()=>{
  expect(findReaderPresentation('yeoul')?.portrait).toBe('assets/characters/yeoul-portrait-uploaded.svg');
  expect(findReaderPresentation('mira')?.portrait).toBe('assets/characters/mira-portrait-uploaded.svg');
  expect(findReaderPresentation('doyun')?.portrait).toBe('assets/characters/doyoon-portrait-v2.webp');
  const ui=readFileSync(new URL('../apps/web/free-chat.js',import.meta.url),'utf8');
  expect(ui).toContain("findReaderPresentation(key==='doyoon'?'doyun':key)");
  expect(ui).not.toContain('yeoul-portrait-v2.webp');expect(ui).not.toContain('mira-portrait-v2.webp');
 });
 it('returns grounded conversation when polish still repeats solar-term jargon or exact date',async()=>{
  const fetcher=vi.fn().mockResolvedValueOnce(model('{"mode":"saju","followup":false,"domains":["career"],"scope":"monthly","year":2027,"month":1}'))
   .mockResolvedValueOnce(model('소한 지나기 전까지는 1월 5일에 중요한 변화가 있어요. 무리하지 마세요.'))
   .mockResolvedValueOnce(model('소한 지나고 나면 1월 5일에 협업을 점검하세요. 무리하지 마세요.'));
  const r=await createFreeChatResponder({key:'sk-or-fixture-123456789',fetchImpl:fetcher})({character:'yeoul',text:'2027년 1월 직장 인간관계의 사주 흐름이 어때?',history:[],getSource:route=>getContext(chart,route)});
  expect(r.engineHash).toBe(chart.calculationHash);
  expect(r.answer).not.toContain('소한');expect(r.answer).not.toContain('1월 5일');expect(r.answer).toContain('무리하지 마세요');
 });
 it('isolates route and rejects malformed query before any auth',async()=>{
  expect(await tryHandleFreeChatV1(new Request('https://myeongha.gycha0109.workers.dev/api/chat'),{})).toBeNull();
  expect((await tryHandleFreeChatV1(new Request('https://myeongha.gycha0109.workers.dev/api/free-chat/state?subject=other'),{}))?.status).toBe(404);
  expect((await tryHandleFreeChatV1(new Request('https://myeongha.gycha0109.workers.dev/api/free-chat/turn'),{}))?.status).toBe(405);
 });
});

describe('Shared customer header',()=>{
 it('keeps the chat layout on the same product header markup, theme and nav sources',()=>{
  const read=(p:string)=>readFileSync(new URL('../apps/web/'+p,import.meta.url),'utf8');
  const chat=read('free-chat.html'),my=read('my.html'),css=read('free-chat.css'),js=read('free-chat.js');
  const links=(html:string)=>[...html.matchAll(/class="product-nav-link" href="([^"]+)"/g)].map(m=>m[1]);
  expect(links(chat)).toEqual(links(my));
  expect(chat).toContain('class="product-header"');expect(chat).toContain('shared-product-header.css');
  expect(chat).toContain('product-theme.js');expect(chat).toContain('ui-i18n.js');
  expect(chat.match(/href="free-chat.html" aria-current="page"/g)).toHaveLength(2);
  expect(chat.match(/class="mobile-nav-link"/g)).toHaveLength(5);
  expect(css).not.toMatch(/^header\s*\{/m);expect(js).not.toContain("$('theme').onclick");
 });
});

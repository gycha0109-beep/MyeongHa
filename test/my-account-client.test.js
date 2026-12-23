import { describe,it,expect,vi } from 'vitest';
import { createMyRuntimeClient } from '../apps/web/my-runtime-client.js';
const envelope=data=>Response.json({ok:true,data,meta:{apiContractVersion:'v0.9',requestId:'test',serverTime:'2026-12-23T12:00:00Z'}});
const bearer=async()=>({kind:'member',token:'member-token'});
describe('My account connection',()=>{
 it('submits only birth revision precondition and user input, then accepts actual receipt',async()=>{
  const f=vi.fn(async()=>envelope({revisionId:'new-id',revisionNo:2}));
  const c=createMyRuntimeClient({fetchImpl:f,resolveBearer:bearer});
  const body={expectedRevisionId:'old-id',input:{birthDate:'1990-01-01',calendarType:'solar',birthTime:null,timeKnown:false,isLeapMonth:false,sex:null}};
  expect(await c.editBirthProfile(body)).toEqual({revisionId:'new-id',revisionNo:2});
  const [url,opts]=f.mock.calls[0];expect(url).toBe('/api/me/birth-profile/edit');expect(opts.method).toBe('POST');expect(JSON.parse(opts.body)).toEqual(body);expect(opts.headers.Authorization).toBe('Bearer member-token');
 });
 it('preserves revision conflict and fails closed on malformed purchase data',async()=>{
  const c=createMyRuntimeClient({fetchImpl:async()=>new Response(null,{status:409}),resolveBearer:bearer});
  await expect(c.editBirthProfile({})).rejects.toMatchObject({status:409});
  const malformed=createMyRuntimeClient({fetchImpl:async()=>envelope({}),resolveBearer:bearer});
  await expect(malformed.readCommerceHistory()).rejects.toMatchObject({code:'WEB_MY_COMMERCE_MALFORMED'});
 });
 it('uses authenticated no-store reads and preserves actual empty and nonempty results',async()=>{
  const data={purchases:[{id:'one',amount:'8900'}],passes:[],events:[],credits:[],usage:[],hasMore:false};
  const f=vi.fn(async()=>envelope(data));const c=createMyRuntimeClient({fetchImpl:f,resolveBearer:bearer});
  expect(await c.readCommerceHistory()).toEqual(data);expect(f.mock.calls[0][0]).toBe('/api/me/commerce-history');expect(f.mock.calls[0][1]).toMatchObject({method:'GET',cache:'no-store'});
  const noAuth=createMyRuntimeClient({fetchImpl:f,resolveBearer:async()=>null});await expect(noAuth.readCommerceHistory()).rejects.toMatchObject({code:'WEB_MY_SESSION_REQUIRED'});
 });
});

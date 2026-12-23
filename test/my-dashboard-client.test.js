import {describe,it,expect,vi} from 'vitest';
import {createMyRuntimeClient} from '../apps/web/my-runtime-client.js';
const meta={apiContractVersion:'v0.9',requestId:'dashboard',serverTime:'2026-12-23T12:00:00Z'};
const snapshot={account:{subjectKind:'member',subjectStatus:'active',profile:null},birth:{birthProfile:null},history:{purchases:[],passes:[],events:[],credits:[],usage:[],hasMore:false}};
describe('combined dashboard authority',()=>{
 it('uses one private no-store authenticated request for all three views',async()=>{
  const fetchImpl=vi.fn(async()=>Response.json({ok:true,meta,data:snapshot}));
  const resolveBearer=async()=>({kind:'member',token:'member-token'});
  const client=createMyRuntimeClient({fetchImpl,resolveBearer});
  expect(await client.readDashboard()).toEqual(snapshot);
  expect(fetchImpl).toHaveBeenCalledTimes(1);
  expect(fetchImpl.mock.calls[0][0]).toBe('/api/me/dashboard');
  expect(fetchImpl.mock.calls[0][1]).toMatchObject({method:'GET',cache:'no-store',headers:{Authorization:'Bearer member-token'}});
 });
 it('never displays snapshot returned for a replaced session',async()=>{
  const resolveBearer=vi.fn().mockResolvedValueOnce({kind:'member',token:'old'}).mockResolvedValueOnce({kind:'member',token:'new'});
  const client=createMyRuntimeClient({fetchImpl:async()=>Response.json({ok:true,meta,data:snapshot}),resolveBearer});
  await expect(client.readDashboard()).rejects.toMatchObject({code:'WEB_MY_SESSION_REQUIRED'});
 });
 it('rejects partial data without inventing empty history',async()=>{
  const client=createMyRuntimeClient({fetchImpl:async()=>Response.json({ok:true,meta,data:{...snapshot,history:null}}),resolveBearer:async()=>({kind:'member',token:'member-token'})});
  await expect(client.readDashboard()).rejects.toMatchObject({code:'WEB_MY_COMMERCE_MALFORMED'});
 });
});

import {describe,it,expect,vi} from 'vitest';
import {drainLocalNarrativeBatch} from './narrative-queue-drain.js';
describe('local generation queue',()=>{
 it('yields on each of 40 memory deferrals without exhausting the worker; then resumes',async()=>{
  const run=vi.fn<()=>Promise<string>>();
  for(let i=0;i<40;i++)run.mockResolvedValueOnce('deferred');
  run.mockResolvedValueOnce('ready').mockResolvedValueOnce('idle');
  const observed:string[]=[];
  for(let i=0;i<40;i++)expect(await drainLocalNarrativeBatch(run,s=>observed.push(s))).toBe(15000);
  expect(run).toHaveBeenCalledTimes(40);
  expect(await drainLocalNarrativeBatch(run,s=>observed.push(s))).toBe(15000);
  expect(observed.slice(-2)).toEqual(['ready','idle']);
 });
 it('limits a productive batch and yields, instead of shutting down',async()=>{
  const run=vi.fn(async()=> 'ready');
  expect(await drainLocalNarrativeBatch(run,()=>{})).toBe(1000);
  expect(run).toHaveBeenCalledTimes(16);
 });
 it('does not swallow an actual worker error',async()=>{
  await expect(drainLocalNarrativeBatch(async()=>{throw Error('worker_error')},()=>{})).rejects.toThrow('worker_error');
 });
});

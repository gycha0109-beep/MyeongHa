import {describe,it,expect,vi} from 'vitest';
import {startConfirmedReading} from './checkout-auto-generation.js';
const item={id:'chosen',status:'purchased',jobId:null};
describe('automatic generation after verified checkout',()=>{
 it('starts only the selected purchased reading',async()=>{
  const enqueue=vi.fn(async()=>{});
  await startConfirmedReading([{...item,id:'other'},item],x=>x.id==='chosen',()=>true,enqueue);
  expect(enqueue).toHaveBeenCalledExactlyOnceWith(item);
 });
 it.each(['queued','generating','ready','retryable_failed'])('does not re-enqueue %s',async status=>{
  const enqueue=vi.fn();
  await startConfirmedReading([{...item,status,jobId:'existing'}],()=>true,()=>true,enqueue);
  expect(enqueue).not.toHaveBeenCalled();
 });
 it('does not use a changed account or ambiguous purchase',async()=>{
  const enqueue=vi.fn();
  await startConfirmedReading([item],()=>true,()=>false,enqueue);
  await expect(startConfirmedReading([item,item],()=>true,()=>true,enqueue)).rejects.toThrow('PURCHASE_NOT_CONFIRMED');
  expect(enqueue).not.toHaveBeenCalled();
 });
 it('does not start a revoked purchase',async()=>{
  const enqueue=vi.fn();
  await expect(startConfirmedReading([{...item,status:'revoked'}],()=>true,()=>true,enqueue)).rejects.toThrow('PURCHASE_NOT_AVAILABLE');
  expect(enqueue).not.toHaveBeenCalled();
 });
});

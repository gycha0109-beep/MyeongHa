import {afterEach,describe,it,expect,vi} from 'vitest';
vi.mock('../apps/web/product-auth.js',()=>({getActiveBearer:async()=>({kind:'member',token:'test.token.value'})}));
afterEach(()=>vi.unstubAllGlobals());
describe('KICC review page actual click flow',()=>{
 it('loads checkout and calls the SDK after a valid customer opens a product',async()=>{
  const status={textContent:''},panel={hidden:true},login={hidden:true};
  let open;
  const button={hidden:true,disabled:false,dataset:{reviewProduct:'wealth.base'},addEventListener(name,fn){open=fn}};
  vi.stubGlobal('document',{getElementById(id){return{'pg-review-panel':panel,'pg-review-status':status,'pg-review-login':login}[id]},querySelectorAll:()=>[button]});
  vi.stubGlobal('location',{search:'?review=1'});
  const requestPayment=vi.fn(async()=>({code:'FAILURE_TYPE_CANCEL'}));
  vi.stubGlobal('window',{PortOne:{requestPayment}});
  const checkout={currency:'KRW',totalAmount:8900,payMethod:'CARD'};
  const fetch=vi.fn(async path=>Response.json(path.endsWith('/access')?{ok:true,mode:'sandbox'}:{ok:true,mode:'sandbox',checkout}));
  vi.stubGlobal('fetch',fetch);
  await import('../apps/web/pg-review.js');
  await vi.waitFor(()=>expect(button.hidden).toBe(false));
  await vi.waitFor(()=>expect(button.disabled).toBe(false));
  await open();
  expect(requestPayment).toHaveBeenCalledExactlyOnceWith(checkout);
  expect(status.textContent).toContain('FAILURE_TYPE_CANCEL');
  expect(button.disabled).toBe(false);
 });
});

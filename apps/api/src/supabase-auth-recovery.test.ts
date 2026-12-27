import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleSupabaseAuthRequestV1 } from './supabase-auth-http.js';
const env = {MYEONGHA_SUPABASE_URL: 'https://cnsfpcdiyofqvhpcegfc.supabase.co', MYEONGHA_SUPABASE_API_KEY:'test-publishable-key-that-is-long-enough'};
const origin = 'https://myeongha.gycha0109.workers.dev';
const clear = {async check(){return {status:'clear' as const}}};
const compromised = {async check(){return {status:'compromised' as const, occurrenceCount:1}}};
const tokenHash = 'a'.repeat(64);
const request = (body: unknown) => new Request(origin+'/api/auth/reset-password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
afterEach(()=>vi.unstubAllGlobals());
describe('account recovery is separated from member sign-in',()=>{
  it.each([200,400,404,422,429])('masks address existence and per-address throttle (%s)',async(status)=>{
    const fetcher=vi.fn(async(url:string,init:RequestInit)=>{
      expect(new URL(url).pathname).toBe('/auth/v1/recover');
      expect(new URL(url).searchParams.get('redirect_to')).toBe(origin+'/recover.html');
      expect(JSON.parse(String(init.body))).toEqual({email:'test@example.com'});
      return new Response('{}',{status});
    });
    vi.stubGlobal('fetch',fetcher);
    const r=await handleSupabaseAuthRequestV1({request:request({email:' TEST@EXAMPLE.COM ',redirect:'https://evil.example'}),env,action:'recover-password'});
    expect(r.status).toBe(200); expect(await r.json()).toEqual({ok:true,data:{status:'requested'}});
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('never grants recovery from email, user ID or ordinary access token',async()=>{
    const fetcher=vi.fn(); vi.stubGlobal('fetch',fetcher);
    const r=await handleSupabaseAuthRequestV1({request:request({email:'test@example.com',accessToken:'abc',password:'new-secret'}),env,action:'reset-password',passwordCompromiseGuard:clear});
    expect(r.status).toBe(400);expect(fetcher).not.toHaveBeenCalled();
  });
  it('rejects a compromised password before consuming the recovery OTP',async()=>{
    const fetcher=vi.fn(); vi.stubGlobal('fetch',fetcher);
    const r=await handleSupabaseAuthRequestV1({request:request({tokenHash,password:'new-secret'}),env,action:'reset-password',passwordCompromiseGuard:compromised});
    expect(r.status).toBe(422);expect(fetcher).not.toHaveBeenCalled();
  });
  it('requires the exact recovery OTP type, sets password under verified provider session, revokes sessions, returns no tokens',async()=>{
    const calls: string[]=[];
    vi.stubGlobal('fetch',vi.fn(async(url:string,init:RequestInit)=>{
      const parsed=new URL(url), path=parsed.pathname+parsed.search;
      calls.push(path);
      if(parsed.pathname==='/auth/v1/verify'){
        expect(JSON.parse(String(init.body))).toEqual({token_hash:tokenHash,type:'recovery'});
        return Response.json({access_token:'provider-access',refresh_token:'provider-refresh',expires_in:3600});
      }
      expect(init.headers).toMatchObject({Authorization:'Bearer provider-access'});
      if(parsed.pathname==='/auth/v1/user'){
        expect(init.method).toBe('PUT');expect(JSON.parse(String(init.body))).toEqual({password:'new-secret'});
      }
      return Response.json({});
    }));
    const r=await handleSupabaseAuthRequestV1({request:request({tokenHash,password:'new-secret',type:'signup'}),env,action:'reset-password',passwordCompromiseGuard:clear});
    expect(r.status).toBe(200); expect(await r.json()).toEqual({ok:true,data:{status:'reset'}});
    expect(r.headers.has('set-cookie')).toBe(false);expect(calls).toEqual(['/auth/v1/verify','/auth/v1/user','/auth/v1/logout?scope=global']);
  });
  it('does not change a password from expired/used/wrong-type links',async()=>{
    const fetcher=vi.fn(async()=>new Response('{}',{status:403}));vi.stubGlobal('fetch',fetcher);
    const r=await handleSupabaseAuthRequestV1({request:request({tokenHash,password:'new-secret'}),env,action:'reset-password',passwordCompromiseGuard:clear});
    expect(r.status).toBe(400);expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

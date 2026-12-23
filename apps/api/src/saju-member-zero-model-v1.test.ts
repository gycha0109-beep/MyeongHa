import {afterEach,describe,expect,it,vi} from 'vitest';
import {createProductionMemberZeroEditorialProviderV1} from './saju-customer-editorial-openrouter-v1.js';
const config=()=>({captureRaw:vi.fn(),apiKey:'synthetic-only-key',budgetMicroUsd:20000,observe:vi.fn(),transport:vi.fn<(input: string|Request|URL, init?: RequestInit)=>Promise<Response>>()});
const payload={system:'synthetic system',user:JSON.stringify({sections:[{id:'x',evidenceIds:['E1']}]}),promptHash:'synthetic'};
function runtime(){vi.stubEnv('NODE_ENV','production');vi.stubEnv('MYEONGHA_MEMBER_ZERO_ISSUER_MODE','private-ordinary-checkout-v1');vi.stubEnv('CLOUD_RUN_JOB','myeongha-family-pilot-issuer');}
afterEach(()=>vi.unstubAllEnvs());
describe('ordinary-member live editorial transport fence',()=>{
 it('will not use the QA or web runtime for an ordinary order',()=>{
  runtime();vi.stubEnv('MYEONGHA_MEMBER_ZERO_ISSUER_MODE','qa-only');
  const c=config();expect(()=>createProductionMemberZeroEditorialProviderV1(c)).toThrow();expect(c.transport).not.toHaveBeenCalled();
 });
 it('requests only pinned GLM with no fallback and never dispatches the same provider twice',async()=>{
  runtime();const c=config();
  c.transport.mockResolvedValue(Response.json({model:'z-ai/glm-5.3-flash',choices:[{finish_reason:'stop',message:{content:'{"sections":[]}'}}],usage:{cost:0.001}}));
  const run=createProductionMemberZeroEditorialProviderV1(c);
  expect(await run(payload)).toEqual({sections:[]});
  await expect(run(payload)).rejects.toThrow('EDITORIAL_PROVIDER_ALREADY_DISPATCHED');
  const [url,init]=c.transport.mock.calls[0]??[],body=JSON.parse(String(init?.body));
  expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
  expect(body.model).toBe('z-ai/glm-5.3-flash');
  expect(body.provider).toMatchObject({allow_fallbacks:false,zdr:true,data_collection:'deny'});
  expect(c.transport).toHaveBeenCalledTimes(1);
 });
 it('captures the exact model content and distinguishes invalid JSON from truncation',async()=>{
  runtime();
  const c=config();
  const raw='{"sections": [';
  c.transport.mockResolvedValue(Response.json({model:'z-ai/glm-5.3-flash',choices:[{finish_reason:'length',message:{content:raw}}],usage:{cost:0.001}}));
  await expect(createProductionMemberZeroEditorialProviderV1(c)(payload)).rejects.toThrow('EDITORIAL_PROVIDER_INCOMPLETE');
  expect(c.captureRaw).toHaveBeenCalledWith(raw);
  const invalid=config();
  invalid.transport.mockResolvedValue(Response.json({model:'z-ai/glm-5.3-flash',choices:[{finish_reason:'stop',message:{content:raw}}],usage:{cost:0.001}}));
  await expect(createProductionMemberZeroEditorialProviderV1(invalid)(payload)).rejects.toThrow('EDITORIAL_PROVIDER_JSON_PARSE');
  expect(invalid.captureRaw).toHaveBeenCalledWith(raw);
 });
});

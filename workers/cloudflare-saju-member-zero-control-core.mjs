/** Internal-only control ports. No account records, prompts, report keys, or
 * browser request arrive here. RPC bindings are the transport authorization. */
const id=/^[a-z][a-z0-9-]{2,62}$/u;
const projectNumber=/^[0-9]{8,16}$/u;
const productIds=new Set(["wealth.base","business.base","career.base","academic.base","romance.base","marriage.base","interpersonal.base","family.base","health.base","wealth.acquire","wealth.accumulate","wealth.manage","wealth.invest","business.aptitude","business.start","business.manage","business.partner","business.expand","career.aptitude","career.employment","career.change","career.promotion","career.honor","academic.learning","academic.exam","academic.admission","academic.major","romance.new","romance.develop","marriage.spouse","marriage.timing","marriage.conjugal","interpersonal.benefactor","interpersonal.support","interpersonal.cooperate","interpersonal.compete","family.parents","family.siblings","family.children","family.relations","health.seasonal"]);
const sts='https://sts.googleapis.com/v1/token';
const iam='https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/';
const run='https://run.googleapis.com/v2/projects/';
const cloudScope='https://www.googleapis.com/auth/cloud-platform';
const contract='myeongha-member-zero-issuer-v1';
const enc=new TextEncoder();
const token=/^[A-Za-z0-9_.~+/=-]{24,8192}$/;
const b64=b=>Buffer.from(b).toString('base64url');
const json=b=>b64(enc.encode(JSON.stringify(b)));
const req=(condition)=>{if(!condition)throw Error('SAJU_CONTROL_UNAVAILABLE');};
async function postJson(transport,url,data,auth){
 const r=await transport(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(1200),headers:{
  'content-type':'application/json',...(auth?{authorization:'Bearer '+auth}:{})
 },body:JSON.stringify(data)});
 req(r.ok);
 if(url.endsWith(':run')){await r.body?.cancel();return null;}
 const stream=r.body?.getReader();req(stream);
 let size=0,body=[];try{for(;;){const x=await stream.read();if(x.done)break;size+=x.value.length;
  if(size>12288){await stream.cancel();throw Error('SAJU_CONTROL_UNAVAILABLE');}body.push(x.value);}
 }finally{stream.releaseLock();}
 return JSON.parse(Buffer.concat(body).toString('utf8'));
}

/** Separate WIF trust, short-lived impersonation; no Google service account
 * private key is created. The OIDC signing secret belongs only to this Worker. */
export function createExactGoogleWakeTransportV1(cfg,transport=fetch,now=Date.now){
 const {project,projectNumericId,pool,provider,controlServiceAccount,issuer,keyId,oidcPrivateJwk,region,job}=cfg;
 req([project,pool,provider].every(x=>typeof x==='string'&&id.test(x))&&projectNumber.test(projectNumericId)&&
    region==='asia-southeast1'&&job==='myeongha-family-pilot-issuer'&&
    controlServiceAccount==='myeongha-member-zero-wake@'+project+'.iam.gserviceaccount.com'&&
    /^https:\/\/[a-z0-9.-]+\.workers\.dev$/u.test(issuer)&&/^[A-Za-z0-9._-]{1,64}$/u.test(keyId));
 const providerPath='//iam.googleapis.com/projects/'+projectNumericId+'/locations/global/workloadIdentityPools/'+pool+'/providers/'+provider;
 const jobUrl=run+project+'/locations/'+region+'/jobs/'+job+':run';
 return async()=>{
  const jwk=typeof oidcPrivateJwk==='string'?JSON.parse(oidcPrivateJwk):oidcPrivateJwk;
  req(jwk?.kty==='RSA'&&jwk.alg==='RS256'&&jwk.kid===keyId&&typeof jwk.d==='string'&&typeof jwk.n==='string'&&jwk.n.length>=342);
  const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  const iat=Math.floor(now()/1000);
  const unsigned=json({typ:'JWT',alg:'RS256',kid:keyId})+'.'+json({
   iss:issuer,sub:'myeongha-member-zero-wake',aud:'https:'+providerPath,iat,exp:iat+90,jti:crypto.randomUUID(),
  });
  const signed=unsigned+'.'+b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,enc.encode(unsigned)));
  const federated=await postJson(transport,sts,{
   audience:providerPath,grantType:'urn:ietf:params:oauth:grant-type:token-exchange',
   requestedTokenType:'urn:ietf:params:oauth:token-type:access_token',scope:cloudScope,
   subjectTokenType:'urn:ietf:params:oauth:token-type:jwt',subjectToken:signed,
  });
  req(typeof federated?.access_token==='string'&&token.test(federated.access_token));
  const delegated=await postJson(transport,iam+controlServiceAccount+':generateAccessToken',
   {scope:[cloudScope],lifetime:'600s'},federated.access_token);
  req(typeof delegated?.accessToken==='string'&&token.test(delegated.accessToken));
  const end=Date.parse(delegated.expireTime);req(end>now()+2000&&end<=now()+610000);
  await postJson(transport,jobUrl,{},delegated.accessToken);
 };
}

export function createMemberZeroControlCoreV1({readOfferWindow,reserveWake,executeJob,now=Date.now}){
 async function readiness(){
  const x=await readOfferWindow();
  if(!x||!(x.until>now()+1000&&x.until<=now()+300000)||!Array.isArray(x.productIds)||
   !x.productIds.length||x.productIds.length>productIds.size||!x.productIds.every(p=>productIds.has(p)))return null;
  return {...x,productIds:[...new Set(x.productIds)]};
 }
 return {
  async offers(){
   try{
    const ready=await readiness();
    return ready?{contract,until:ready.until,productIds:ready.productIds}:null;
   }catch{return null;}
  },
  async wake(){
   try{
    // Jobs already reserved at checkout must still dispatch if reservations
    // consume the last offered slot. reserveWake rechecks the job's own lease.
    const reserved=await reserveWake();
    if(reserved==='empty')return 202;
    if(reserved!=='reserved')return 503;
    await executeJob();return 202;
   }catch{return 503;} // ambiguous dispatch never retries on this invocation
  },
 };
}

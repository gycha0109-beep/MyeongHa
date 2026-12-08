import type { ExpertV11FoundationPostgres, ExpertV11Spec } from './saju-expert-v11-foundation-postgres.js';
import type { ExpertV11FoundationWorker } from './saju-expert-v11-foundation-worker.js';

type Identity = { userId: string; subjectId: string };
const reply = (status: number, body: unknown) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const maxRequestBytes = 8192;

async function readRequest(request: Request) {
  const stream = request.body?.getReader();
  if (!stream) return '';
  const parts: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const next = await stream.read();
      if (next.done) return Buffer.concat(parts, length).toString('utf8');
      length += next.value.length;
      if (length > maxRequestBytes) {
        await stream.cancel();
        return undefined;
      }
      parts.push(next.value);
    }
  } finally { stream.releaseLock(); }
}

/** Isolated HTTP edge. It queues work and reads state. Engine execution belongs to a separate worker. */
export function createExpertV11FoundationHttp(ports: {
  db: Pick<ExpertV11FoundationPostgres,'enqueue'|'transaction'> & {owned: (c:import('pg').PoolClient,identity:Identity,id:string)=>Promise<{job:{state:string}}>};
  authenticate: (request: Request) => Promise<Identity | null>;
  reader: Pick<ExpertV11FoundationWorker, 'read'> & {pdf?:(identity:Identity,id:string)=>Promise<Buffer>;metadata?:(identity:Identity,id:string)=>Promise<unknown>};
}) {
  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    if (process.env.NODE_ENV === 'production' || process.env.MYEONGHA_EXPERT_V11_DB !== 'explicit-local-only'
      || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
      return reply(503, { code: 'EXPERT_V11_PRODUCTION_ISSUANCE_HELD' });
    }
    const identity = await ports.authenticate(request);
    if (!identity) return reply(401, { code: 'AUTH_REQUIRED' });
    try {
      if (request.method === 'POST' && url.pathname === '/isolated/expert-v11/jobs') {
        const body = await readRequest(request);
        if (body === undefined) return reply(413, { code: 'EXPERT_V11_REQUEST_TOO_LARGE' });
        return reply(202, await ports.db.enqueue(identity, JSON.parse(body) as ExpertV11Spec));
      }
      const match = /^\/isolated\/expert-v11\/jobs\/([a-f0-9-]{36})(\/(?:reader|pdf|retention))?$/u.exec(url.pathname);
      if (!match?.[1] || request.method !== 'GET') return reply(404, { code: 'NOT_FOUND' });
      const jobId = match[1];
      if(match[2]==='/pdf'){
        if(!ports.reader.pdf)return reply(404,{code:'NOT_FOUND'});
        const pdf=await ports.reader.pdf(identity,jobId);
        return new Response(new Uint8Array(pdf),{headers:{'content-type':'application/pdf','content-disposition':'attachment; filename="myeongha-reading.pdf"','cache-control':'private, no-store','x-content-type-options':'nosniff'}});
      }
      if(match[2]==='/retention')return ports.reader.metadata?reply(200,await ports.reader.metadata(identity,jobId)):reply(404,{code:'NOT_FOUND'});
      if (match[2]) return reply(200, await ports.reader.read(identity, jobId));
      return reply(200, await ports.db.transaction(async client => {
        const { job } = await ports.db.owned(client, identity, jobId);
        return { jobId, state: job.state };
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (error instanceof SyntaxError || ['EXPERT_V11_SPEC_INVALID', 'EXPERT_V11_PRODUCT_INVALID',
        'EXPERT_V11_PRODUCT_UNAVAILABLE', 'EXPERT_V11_PAIR_SCOPE', 'EXPERT_V11_PERIOD_UNSUPPORTED',
        'EXPERT_V11_REFERENCE','EXPERT_V11_V3_SPEC_INVALID','EXPERT_V11_V3_PERIOD_NOT_VERIFIED','EXPERT_V11_V3_PERIOD_INVALID'].includes(message)) return reply(400, { code: 'EXPERT_V11_REQUEST_INVALID' });
      if (message === 'EXPERT_V11_QUEUE_FULL') return reply(429, { code: message });
      if (message === 'EXPERT_V11_REQUEST_ALREADY_BOUND') return reply(409, { code: message });
      if (message === 'EXPERT_V11_PDF_UNAVAILABLE') return reply(404,{code:message});
      if (message === 'EXPERT_V11_REPORT_EXPIRED') return reply(410, { code: message });
      if (message === 'EXPERT_V11_ARTIFACT_NOT_READY') return reply(409, { code: message });
      if (['EXPERT_V11_CURRENT_PURCHASE_REQUIRED', 'EXPERT_V11_PAIR_CONSENT_REQUIRED', 'EXPERT_V11_JOB_UNAVAILABLE',
        'EXPERT_V11_BIRTH_REVISION_UNAVAILABLE'].includes(message)) return reply(404, { code: 'NOT_FOUND' });
      return reply(503, { code: 'EXPERT_V11_SERVICE_UNAVAILABLE' });
    }
  };
}

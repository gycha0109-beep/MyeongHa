export type MyeongHaFetchV1 = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

export type MyeongHaApiErrorKindV1 =
  | 'network'
  | 'malformed_response'
  | 'http';

export class MyeongHaApiClientErrorV1 extends Error {
  constructor(
    readonly kind: MyeongHaApiErrorKindV1,
    readonly code: string,
    message: string,
    readonly status: number | null = null,
    readonly retryable = false,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'MyeongHaApiClientErrorV1';
  }
}

export interface MyeongHaApiClientOptionsV1 {
  readonly origin: string;
  readonly fetchImpl?: MyeongHaFetchV1;
}

export interface MyeongHaApiRequestV1 {
  readonly method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  readonly path: string;
  readonly bearer?: string;
  readonly guestBearer?: string;
  readonly body?: unknown;
  /** Negotiate receipt support; this is never source-use authorization. */
  readonly deliveryReceipt?: 'v1';
  /** Explicit bearer-only native requests must not attach ambient cookies. */
  readonly credentials?: 'omit';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeOrigin(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch (error) {
    throw new MyeongHaApiClientErrorV1(
      'malformed_response',
      'CLIENT_ORIGIN_INVALID',
      'MyeongHa API origin must be an absolute HTTP(S) origin.',
      null,
      false,
      { cause: error },
    );
  }

  if (
    (url.protocol !== 'https:' && url.protocol !== 'http:') ||
    url.username !== '' ||
    url.password !== '' ||
    url.search !== '' ||
    url.hash !== '' ||
    (url.pathname !== '/' && url.pathname !== '')
  ) {
    throw new MyeongHaApiClientErrorV1(
      'malformed_response',
      'CLIENT_ORIGIN_INVALID',
      'MyeongHa API origin must contain only scheme, host, and optional port.',
    );
  }

  return url.origin;
}

function normalizeBearer(value: string): string {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > 4096 ||
    /\s/u.test(value)
  ) {
    throw new MyeongHaApiClientErrorV1(
      'malformed_response',
      'CLIENT_BEARER_INVALID',
      'MyeongHa bearer credential is malformed.',
    );
  }
  return value;
}

function responseError(
  response: Response,
  payload: Record<string, unknown> | null,
): MyeongHaApiClientErrorV1 {
  const errorObject = payload !== null && isRecord(payload.error)
    ? payload.error
    : null;
  const code = errorObject !== null && typeof errorObject.code === 'string'
    ? errorObject.code
    : 'API_REQUEST_FAILED';
  const retryable = errorObject !== null && typeof errorObject.retryable === 'boolean'
    ? errorObject.retryable
    : false;

  return new MyeongHaApiClientErrorV1(
    'http',
    code,
    `MyeongHa API request failed with status ${response.status}.`,
    response.status,
    retryable,
  );
}

async function readJsonEnvelope(response: Response): Promise<Record<string, unknown>> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    throw new MyeongHaApiClientErrorV1(
      'malformed_response',
      'API_RESPONSE_NOT_JSON',
      'MyeongHa API response is not valid JSON.',
      response.status,
      false,
      { cause: error },
    );
  }

  if (!isRecord(payload)) {
    throw new MyeongHaApiClientErrorV1(
      'malformed_response',
      'API_RESPONSE_INVALID',
      'MyeongHa API response envelope is malformed.',
      response.status,
    );
  }

  return payload;
}

export class MyeongHaApiClientV1 {
  readonly origin: string;
  private readonly fetchImpl: MyeongHaFetchV1;

  constructor(options: MyeongHaApiClientOptionsV1) {
    this.origin = normalizeOrigin(options.origin);
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  }

  async requestReadingPdf(path:string,bearer:string):Promise<Uint8Array>{
    if(!path.startsWith('/api/me?__myeongha_narrative_route=pdf&')&&!/^\/api\/approved-saju\/temporal\/pdf\?readingId=[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iu.test(path))throw new MyeongHaApiClientErrorV1('malformed_response','CLIENT_PATH_INVALID','Invalid PDF path.');
    const response=await this.fetchImpl(new URL(path,this.origin),{method:'GET',headers:{Accept:'application/pdf',Authorization:'Bearer '+normalizeBearer(bearer)},credentials:'omit',redirect:'error',cache:'no-store'});
    if(!response.ok)throw responseError(response,null);
    if(response.headers.get('content-type')?.split(';')[0]!=='application/pdf')throw new MyeongHaApiClientErrorV1('malformed_response','PDF_INVALID','Invalid PDF response.');
    const bytes=new Uint8Array(await response.arrayBuffer());
    if(bytes.length>32*1024*1024||bytes.length<5||String.fromCharCode(...bytes.subarray(0,5))!=='%PDF-')throw new MyeongHaApiClientErrorV1('malformed_response','PDF_INVALID','Invalid PDF response.');
    return bytes;
  }
  async requestData(input: MyeongHaApiRequestV1): Promise<unknown> {
    if (!input.path.startsWith('/') || input.path.startsWith('//')) {
      throw new MyeongHaApiClientErrorV1(
        'malformed_response',
        'CLIENT_PATH_INVALID',
        'MyeongHa API request path must be origin-relative.',
      );
    }

    const headers = new Headers({ Accept: 'application/json' });
    if (input.bearer !== undefined) {
      headers.set('Authorization', `Bearer ${normalizeBearer(input.bearer)}`);
    }
    if (input.guestBearer !== undefined) {
      headers.set('x-myeongha-guest-bearer', normalizeBearer(input.guestBearer));
    }
    if (input.body !== undefined) {
      headers.set('Content-Type', 'application/json');
    }
    if (input.deliveryReceipt === 'v1') {
      headers.set('x-myeongha-delivery-receipt', 'v1');
    }

    let response: Response;
    try {
      response = await this.fetchImpl(new URL(input.path, this.origin), {
        method: input.method,
        headers,
        cache: 'no-store',
        ...(input.credentials === 'omit' ? { credentials: 'omit' as const } : {}),
        ...(input.body === undefined ? {} : { body: JSON.stringify(input.body) }),
      });
    } catch (error) {
      throw new MyeongHaApiClientErrorV1(
        'network',
        'API_NETWORK_FAILED',
        'MyeongHa API request could not reach the server.',
        null,
        true,
        { cause: error },
      );
    }

    const payload = await readJsonEnvelope(response);

    if (!response.ok || payload.ok !== true) {
      throw responseError(response, payload);
    }
    if (!Object.prototype.hasOwnProperty.call(payload, 'data')) {
      throw new MyeongHaApiClientErrorV1(
        'malformed_response',
        'API_RESPONSE_DATA_MISSING',
        'MyeongHa API success response omitted data.',
        response.status,
      );
    }

    return payload.data;
  }
}

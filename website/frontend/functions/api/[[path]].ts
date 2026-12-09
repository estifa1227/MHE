export interface PagesProxyEnv {
  BACKEND_ORIGIN?: string;
  PROXY_TIMEOUT_MS?: string;
}

export interface PagesFunctionContext<Env = PagesProxyEnv> {
  request: Request;
  env: Env;
  params: Record<string, string | string[]>;
  waitUntil?: (promise: Promise<unknown>) => void;
  next?: () => Promise<Response>;
}

const DEFAULT_PROXY_TIMEOUT_MS = 55_000;

const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'trailers',
  'transfer-encoding',
  'upgrade',
  'host',
]);

const HOP_BY_HOP_RESPONSE_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'trailers',
  'transfer-encoding',
  'upgrade',
]);

function jsonError(status: number, code: string, message: string): Response {
  return new Response(
    JSON.stringify({
      error: {
        code,
        message,
      },
    }),
    {
      status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    },
  );
}

function parseBoundedTimeout(raw: string | undefined): number {
  if (!raw || !raw.trim()) return DEFAULT_PROXY_TIMEOUT_MS;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed)) return DEFAULT_PROXY_TIMEOUT_MS;
  return Math.min(120_000, Math.max(10, parsed));
}

export class ProxyConfigError extends Error {
  public readonly reason: 'missing' | 'invalid';

  constructor(reason: 'missing' | 'invalid', message: string) {
    super(message);
    this.reason = reason;
  }
}

export function resolveBackendTargetUrl(
  requestUrl: string,
  rawBackendOrigin: string | undefined,
): URL {
  const trimmed = (rawBackendOrigin ?? '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim();
  if (!trimmed) {
    throw new ProxyConfigError('missing', 'BACKEND_ORIGIN is not configured');
  }

  let originUrl: URL;
  try {
    originUrl = new URL(trimmed);
  } catch {
    throw new ProxyConfigError('invalid', 'BACKEND_ORIGIN is not a valid URL');
  }

  if (originUrl.protocol !== 'http:' && originUrl.protocol !== 'https:') {
    throw new ProxyConfigError(
      'invalid',
      'BACKEND_ORIGIN must use http or https',
    );
  }

  const incoming = new URL(requestUrl);
  const basePath = originUrl.pathname.replace(/\/+$/, '');
  originUrl.pathname = `${basePath}${incoming.pathname}`;
  originUrl.search = incoming.search;
  originUrl.hash = '';
  return originUrl;
}

function extractSetCookieValues(headers: Headers): string[] {
  const extended = headers as Headers & {
    getSetCookie?: () => string[];
    getAll?: (name: string) => string[];
  };
  if (typeof extended.getSetCookie === 'function') {
    const cookies = extended.getSetCookie();
    if (Array.isArray(cookies)) return cookies;
  }
  if (typeof extended.getAll === 'function') {
    const cookies = extended.getAll('set-cookie');
    if (Array.isArray(cookies)) return cookies;
  }
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

function buildForwardRequestHeaders(incoming: Request): Headers {
  const out = new Headers();
  incoming.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (HOP_BY_HOP_REQUEST_HEADERS.has(lower)) return;
    out.append(key, value);
  });

  const url = new URL(incoming.url);
  if (!out.has('x-forwarded-host')) {
    out.set('x-forwarded-host', url.host);
  }
  if (!out.has('x-forwarded-proto')) {
    out.set('x-forwarded-proto', url.protocol.replace(/:$/, ''));
  }

  const cfConnectingIp = incoming.headers.get('cf-connecting-ip');
  if (cfConnectingIp) {
    const existingXff = out.get('x-forwarded-for');
    out.set(
      'x-forwarded-for',
      existingXff ? `${existingXff}, ${cfConnectingIp}` : cfConnectingIp,
    );
  }

  return out;
}

function buildForwardResponseHeaders(upstreamHeaders: Headers): Headers {
  const out = new Headers();
  upstreamHeaders.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (HOP_BY_HOP_RESPONSE_HEADERS.has(lower) || lower === 'set-cookie') {
      return;
    }
    out.append(key, value);
  });

  for (const cookie of extractSetCookieValues(upstreamHeaders)) {
    out.append('Set-Cookie', cookie);
  }

  return out;
}

export async function proxyApiRequest(
  context: PagesFunctionContext<PagesProxyEnv>,
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  const { request } = context;
  const env = context.env ?? {};

  let targetUrl: URL;
  try {
    targetUrl = resolveBackendTargetUrl(request.url, env.BACKEND_ORIGIN);
  } catch (error) {
    const isMissing =
      error instanceof ProxyConfigError && error.reason === 'missing';
    console.error(
      isMissing
        ? 'Pages API proxy misconfigured: BACKEND_ORIGIN is missing in this environment'
        : 'Pages API proxy misconfigured: BACKEND_ORIGIN is not a valid http/https URL',
    );
    return jsonError(
      500,
      'PROXY_MISCONFIGURED',
      isMissing
        ? 'API proxy target BACKEND_ORIGIN is missing in this Cloudflare Pages environment (set it for both Production and Preview, then redeploy).'
        : 'API proxy target BACKEND_ORIGIN must be a valid http or https URL.',
    );
  }

  const forwardHeaders = buildForwardRequestHeaders(request);
  const method = request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD' && request.body !== null;

  const timeoutMs = parseBoundedTimeout(env.PROXY_TIMEOUT_MS);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let upstreamResponse: Response;
  try {
    const init: RequestInit & { duplex?: 'half' } = {
      method,
      headers: forwardHeaders,
      redirect: 'manual',
      signal: controller.signal,
    };
    if (hasBody) {
      init.body = request.body;
      init.duplex = 'half';
    }

    upstreamResponse = await fetcher(targetUrl.toString(), init);
  } catch (error) {
    const isAbort =
      error instanceof Error &&
      (error.name === 'AbortError' ||
        error.message.toLowerCase().includes('abort'));
    if (isAbort) {
      console.error('Pages API proxy request timed out', {
        path: targetUrl.pathname,
        timeoutMs,
      });
      return jsonError(
        504,
        'GATEWAY_TIMEOUT',
        'The backend server took too long to respond. Please try again.',
      );
    }

    console.error('Pages API proxy failed to reach backend', {
      path: targetUrl.pathname,
    });
    return jsonError(
      502,
      'BAD_GATEWAY',
      'Unable to reach the backend service.',
    );
  } finally {
    clearTimeout(timer);
  }

  const responseHeaders = buildForwardResponseHeaders(upstreamResponse.headers);
  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}

export const onRequest = (
  context: PagesFunctionContext<PagesProxyEnv>,
): Promise<Response> => {
  return proxyApiRequest(context);
};

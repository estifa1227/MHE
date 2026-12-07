export interface WorkerEnv {
  TELEGRAM_WEBHOOK_SECRET: string;
  BACKEND_URL: string;
  BOT_INTERNAL_API_KEY: string;
  BOT_HMAC_SECRET: string;
  BACKEND_TIMEOUT_MS?: string;
  MAX_BODY_BYTES?: string;
}

const DEFAULT_BACKEND_TIMEOUT_MS = 45_000;
const DEFAULT_MAX_BODY_BYTES = 262_144; // 256 KB
const textEncoder = new TextEncoder();

function jsonResponse(
  status: number,
  body: Record<string, unknown>,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function parseBoundedInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (!raw || !raw.trim()) return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export async function timingSafeEqualViaDigest(
  a: string,
  b: string,
): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', textEncoder.encode(a)),
    crypto.subtle.digest('SHA-256', textEncoder.encode(b)),
  ]);
  const bytesA = new Uint8Array(hashA);
  const bytesB = new Uint8Array(hashB);
  if (bytesA.length !== bytesB.length) return false;
  let diff = 0;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= bytesA[i]! ^ bytesB[i]!;
  }
  return diff === 0;
}

export async function signInternalWebhookRequest(params: {
  timestamp: string;
  method: string;
  originalUrl: string;
  rawBody: string;
  hmacSecret: string;
}): Promise<string> {
  const payload = `${params.timestamp}.${params.method.toUpperCase()}.${params.originalUrl}.${params.rawBody}`;
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(params.hmacSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signatureBuffer = await crypto.subtle.sign(
    'HMAC',
    key,
    textEncoder.encode(payload),
  );
  const bytes = new Uint8Array(signatureBuffer);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function resolveBackendWebhookUrl(rawBaseUrl: string): URL {
  const parsed = new URL(rawBaseUrl.trim());
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('BACKEND_URL must use http or https');
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  if (cleanPath.endsWith('/api/internal/telegram/webhook')) {
    parsed.pathname = cleanPath;
  } else if (cleanPath.endsWith('/api/internal/telegram')) {
    parsed.pathname = `${cleanPath}/webhook`;
  } else {
    parsed.pathname = `${cleanPath}/api/internal/telegram/webhook`;
  }
  return parsed;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function handleTelegramWebhookRequest(
  request: Request,
  env: WorkerEnv,
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse(
      405,
      { ok: false, error: 'METHOD_NOT_ALLOWED' },
      { Allow: 'POST' },
    );
  }

  let reqUrl: URL;
  try {
    reqUrl = new URL(request.url);
  } catch {
    return jsonResponse(400, { ok: false, error: 'INVALID_REQUEST_URL' });
  }

  if (reqUrl.pathname !== '/' && reqUrl.pathname !== '/webhook') {
    return jsonResponse(404, { ok: false, error: 'NOT_FOUND' });
  }

  const webhookSecret = env.TELEGRAM_WEBHOOK_SECRET?.trim() ?? '';
  const apiKey = env.BOT_INTERNAL_API_KEY?.trim() ?? '';
  const hmacSecret = env.BOT_HMAC_SECRET?.trim() ?? '';
  const rawBackendUrl = env.BACKEND_URL?.trim() ?? '';

  if (!webhookSecret || !apiKey || !hmacSecret || !rawBackendUrl) {
    console.error('Worker missing required webhook configuration');
    return jsonResponse(500, { ok: false, error: 'WORKER_MISCONFIGURED' });
  }

  let targetUrl: URL;
  try {
    targetUrl = resolveBackendWebhookUrl(rawBackendUrl);
  } catch {
    console.error('Worker BACKEND_URL configuration is invalid');
    return jsonResponse(500, { ok: false, error: 'WORKER_MISCONFIGURED' });
  }

  const providedSecret =
    request.headers.get('x-telegram-bot-api-secret-token')?.trim() ?? '';
  if (!providedSecret) {
    return jsonResponse(401, { ok: false, error: 'UNAUTHORIZED' });
  }

  const secretMatches = await timingSafeEqualViaDigest(
    providedSecret,
    webhookSecret,
  );
  if (!secretMatches) {
    return jsonResponse(401, { ok: false, error: 'UNAUTHORIZED' });
  }

  const maxBodyBytes = parseBoundedInt(
    env.MAX_BODY_BYTES,
    DEFAULT_MAX_BODY_BYTES,
    1024,
    1_048_576,
  );

  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBodyBytes) {
      return jsonResponse(413, { ok: false, error: 'PAYLOAD_TOO_LARGE' });
    }
  }

  const rawBody = await request.text();
  if (!rawBody.trim()) {
    return jsonResponse(400, { ok: false, error: 'INVALID_JSON' });
  }

  if (textEncoder.encode(rawBody).byteLength > maxBodyBytes) {
    return jsonResponse(413, { ok: false, error: 'PAYLOAD_TOO_LARGE' });
  }

  let parsedUpdate: unknown;
  try {
    parsedUpdate = JSON.parse(rawBody);
  } catch {
    return jsonResponse(400, { ok: false, error: 'INVALID_JSON' });
  }

  if (
    !isPlainRecord(parsedUpdate) ||
    typeof parsedUpdate.update_id !== 'number' ||
    !Number.isSafeInteger(parsedUpdate.update_id) ||
    parsedUpdate.update_id <= 0
  ) {
    return jsonResponse(400, { ok: false, error: 'INVALID_TELEGRAM_UPDATE' });
  }

  const timeoutMs = parseBoundedInt(
    env.BACKEND_TIMEOUT_MS,
    DEFAULT_BACKEND_TIMEOUT_MS,
    10,
    55_000,
  );

  const timestamp = String(Date.now());
  const originalUrl = `${targetUrl.pathname}${targetUrl.search}`;
  const signature = await signInternalWebhookRequest({
    timestamp,
    method: 'POST',
    originalUrl,
    rawBody,
    hmacSecret,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let upstreamRes: Response;
  try {
    upstreamRes = await fetcher(targetUrl.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-internal-api-key': apiKey,
        'x-timestamp': timestamp,
        'x-signature': signature,
        'x-telegram-update-id': String(parsedUpdate.update_id),
      },
      body: rawBody,
      signal: controller.signal,
    });
  } catch (error) {
    const isAbort =
      error instanceof Error &&
      (error.name === 'AbortError' ||
        error.message.toLowerCase().includes('abort'));
    if (isAbort) {
      console.error('Backend webhook forward timed out', {
        updateId: parsedUpdate.update_id,
        timeoutMs,
      });
      return jsonResponse(504, { ok: false, error: 'BACKEND_TIMEOUT' });
    }
    console.error('Backend webhook forward network error', {
      updateId: parsedUpdate.update_id,
    });
    return jsonResponse(502, { ok: false, error: 'BACKEND_UNREACHABLE' });
  } finally {
    clearTimeout(timer);
  }

  if (upstreamRes.status === 400) {
    return jsonResponse(400, { ok: false, error: 'INVALID_TELEGRAM_UPDATE' });
  }

  if (!upstreamRes.ok) {
    console.error('Backend webhook forward returned error status', {
      updateId: parsedUpdate.update_id,
      status: upstreamRes.status,
    });
    return jsonResponse(502, { ok: false, error: 'BACKEND_FORWARD_FAILED' });
  }

  const upstreamPayload = (await upstreamRes.json().catch(() => ({}))) as {
    status?: string;
  };

  return jsonResponse(200, {
    ok: true,
    forwarded: true,
    updateId: parsedUpdate.update_id,
    status: upstreamPayload.status ?? 'processed',
  });
}

export default {
  fetch(request: Request, env: WorkerEnv): Promise<Response> {
    return handleTelegramWebhookRequest(request, env);
  },
};

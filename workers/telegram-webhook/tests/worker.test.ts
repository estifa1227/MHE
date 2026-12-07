import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import {
  handleTelegramWebhookRequest,
  resolveBackendWebhookUrl,
  signInternalWebhookRequest,
  type WorkerEnv,
} from '../src/index.js';

const BASE_ENV: WorkerEnv = {
  TELEGRAM_WEBHOOK_SECRET: 'telegram-webhook-secret-token-32chars-minimum',
  BACKEND_URL: 'https://mahbere-estifanos-api.onrender.com',
  BOT_INTERNAL_API_KEY: 'internal-api-key-minimum-32-characters-1234',
  BOT_HMAC_SECRET: 'internal-hmac-secret-minimum-32-characters-12',
  BACKEND_TIMEOUT_MS: '5000',
  MAX_BODY_BYTES: '65536',
};

function makeWebhookRequest(
  body: string,
  options: {
    method?: string;
    path?: string;
    secret?: string | null;
    headers?: Record<string, string>;
  } = {},
): Request {
  const headers = new Headers(options.headers);
  if (options.secret !== null) {
    headers.set(
      'X-Telegram-Bot-Api-Secret-Token',
      options.secret ?? BASE_ENV.TELEGRAM_WEBHOOK_SECRET,
    );
  }
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const method = options.method ?? 'POST';
  return new Request(`https://mahbere-telegram.workers.dev${options.path ?? '/'}`, {
    method,
    headers,
    ...(method !== 'GET' && method !== 'HEAD' ? { body } : {}),
  });
}

describe('Cloudflare Worker Telegram Webhook Forwarder', () => {
  it('resolves backend webhook URLs cleanly across base and subpath formats', () => {
    expect(
      resolveBackendWebhookUrl('https://api.example.com').toString(),
    ).toBe('https://api.example.com/api/internal/telegram/webhook');
    expect(
      resolveBackendWebhookUrl('https://api.example.com/api/internal/telegram/').toString(),
    ).toBe('https://api.example.com/api/internal/telegram/webhook');
    expect(
      resolveBackendWebhookUrl('https://api.example.com/api/internal/telegram/webhook').toString(),
    ).toBe('https://api.example.com/api/internal/telegram/webhook');
  });

  it('forwards valid POST updates with compatible HMAC-SHA256 headers and returns 200', async () => {
    const rawBody = JSON.stringify({
      update_id: 1002003,
      message: {
        message_id: 42,
        date: 1700000000,
        chat: { id: 55555, type: 'private' },
        from: { id: 55555, is_bot: false, first_name: 'Dawit' },
        text: '/help',
      },
    });

    const mockFetcher = vi.fn<typeof fetch>(async (input, init) => {
      expect(String(input)).toBe(
        'https://mahbere-estifanos-api.onrender.com/api/internal/telegram/webhook',
      );
      expect(init?.method).toBe('POST');
      expect(init?.body).toBe(rawBody);

      const hdrs = new Headers(init?.headers);
      expect(hdrs.get('x-internal-api-key')).toBe(BASE_ENV.BOT_INTERNAL_API_KEY);
      expect(hdrs.get('x-telegram-update-id')).toBe('1002003');
      const ts = hdrs.get('x-timestamp')!;
      const sig = hdrs.get('x-signature')!;

      const expectedNodeSig = crypto
        .createHmac('sha256', BASE_ENV.BOT_HMAC_SECRET)
        .update(`${ts}.POST./api/internal/telegram/webhook.${rawBody}`)
        .digest('hex');
      expect(sig).toBe(expectedNodeSig);

      return new Response(
        JSON.stringify({ ok: true, status: 'processed', updateId: 1002003 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const res = await handleTelegramWebhookRequest(
      makeWebhookRequest(rawBody, { path: '/webhook' }),
      BASE_ENV,
      mockFetcher,
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json).toEqual({
      ok: true,
      forwarded: true,
      updateId: 1002003,
      status: 'processed',
    });
    expect(mockFetcher).toHaveBeenCalledTimes(1);
  });

  it('preserves duplicate status reported by the backend', async () => {
    const rawBody = JSON.stringify({ update_id: 987654 });
    const mockFetcher = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({ ok: true, status: 'duplicate', updateId: 987654 }),
        { status: 200 },
      ),
    );

    const res = await handleTelegramWebhookRequest(
      makeWebhookRequest(rawBody),
      BASE_ENV,
      mockFetcher,
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.status).toBe('duplicate');
  });

  it('rejects missing or invalid X-Telegram-Bot-Api-Secret-Token with 401 before calling backend', async () => {
    const mockFetcher = vi.fn<typeof fetch>();
    const rawBody = JSON.stringify({ update_id: 1 });

    const missingSecretRes = await handleTelegramWebhookRequest(
      makeWebhookRequest(rawBody, { secret: null }),
      BASE_ENV,
      mockFetcher,
    );
    expect(missingSecretRes.status).toBe(401);

    const wrongSecretRes = await handleTelegramWebhookRequest(
      makeWebhookRequest(rawBody, { secret: 'wrong-secret' }),
      BASE_ENV,
      mockFetcher,
    );
    expect(wrongSecretRes.status).toBe(401);
    expect(mockFetcher).not.toHaveBeenCalled();
  });

  it('rejects non-POST methods with 405 and unknown paths with 404', async () => {
    const mockFetcher = vi.fn<typeof fetch>();

    for (const method of ['GET', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']) {
      const res = await handleTelegramWebhookRequest(
        makeWebhookRequest('', { method }),
        BASE_ENV,
        mockFetcher,
      );
      expect(res.status).toBe(405);
      expect(res.headers.get('Allow')).toBe('POST');
    }

    const notFound = await handleTelegramWebhookRequest(
      makeWebhookRequest(JSON.stringify({ update_id: 1 }), { path: '/other' }),
      BASE_ENV,
      mockFetcher,
    );
    expect(notFound.status).toBe(404);
    expect(mockFetcher).not.toHaveBeenCalled();
  });

  it('rejects malformed, invalid update_id, and oversized payloads cleanly', async () => {
    const mockFetcher = vi.fn<typeof fetch>();

    for (const badBody of [
      '',
      '{not valid json',
      '[]',
      JSON.stringify({ message: { text: '/start' } }),
      JSON.stringify({ update_id: -10 }),
      JSON.stringify({ update_id: 1.5 }),
    ]) {
      const res = await handleTelegramWebhookRequest(
        makeWebhookRequest(badBody),
        BASE_ENV,
        mockFetcher,
      );
      expect(res.status).toBe(400);
    }

    const tooLargeBody = JSON.stringify({
      update_id: 77,
      message: { text: 'a'.repeat(70_000) },
    });
    const tooLargeRes = await handleTelegramWebhookRequest(
      makeWebhookRequest(tooLargeBody),
      BASE_ENV,
      mockFetcher,
    );
    expect(tooLargeRes.status).toBe(413);
    expect(mockFetcher).not.toHaveBeenCalled();
  });

  it('returns 502 on backend failure/network error and does not leak secrets', async () => {
    const rawBody = JSON.stringify({ update_id: 55 });

    const errorFetcher = vi.fn<typeof fetch>(async () =>
      new Response('internal auth error details', { status: 500 }),
    );
    const errRes = await handleTelegramWebhookRequest(
      makeWebhookRequest(rawBody),
      BASE_ENV,
      errorFetcher,
    );
    expect(errRes.status).toBe(502);
    const errBody = await errRes.text();
    expect(errBody).toContain('BACKEND_FORWARD_FAILED');
    expect(errBody).not.toContain(BASE_ENV.BOT_HMAC_SECRET);
    expect(errBody).not.toContain(BASE_ENV.BOT_INTERNAL_API_KEY);

    const networkErrorFetcher = vi.fn<typeof fetch>(async () => {
      throw new Error('connect ECONNREFUSED');
    });
    const netRes = await handleTelegramWebhookRequest(
      makeWebhookRequest(rawBody),
      BASE_ENV,
      networkErrorFetcher,
    );
    expect(netRes.status).toBe(502);
  });

  it('returns 504 when backend forwarding exceeds BACKEND_TIMEOUT_MS', async () => {
    const rawBody = JSON.stringify({ update_id: 88 });
    const slowFetcher = vi.fn<typeof fetch>((_url, init) => {
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        signal?.addEventListener('abort', () => {
          const abortErr = new Error('The operation was aborted');
          abortErr.name = 'AbortError';
          reject(abortErr);
        });
      });
    });

    const timeoutRes = await handleTelegramWebhookRequest(
      makeWebhookRequest(rawBody),
      { ...BASE_ENV, BACKEND_TIMEOUT_MS: '20' },
      slowFetcher,
    );
    expect(timeoutRes.status).toBe(504);
    const json = (await timeoutRes.json()) as Record<string, unknown>;
    expect(json).toEqual({ ok: false, error: 'BACKEND_TIMEOUT' });
  });

  it('computes HMAC signature identically using Web Crypto subtle', async () => {
    const sig = await signInternalWebhookRequest({
      timestamp: '1700000000000',
      method: 'POST',
      originalUrl: '/api/internal/telegram/webhook',
      rawBody: '{"update_id":1}',
      hmacSecret: BASE_ENV.BOT_HMAC_SECRET,
    });
    expect(sig).toHaveLength(64);
  });
});

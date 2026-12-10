import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  onRequest,
  proxyApiRequest,
  resolveBackendTargetUrl,
  type PagesProxyEnv,
} from '../functions/api/[[path]].js';
import { handleDailyLiturgicalRequest } from '../functions/api/public/daily-liturgical.js';
import workerEntry from '../worker.js';

const FRONTEND_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);

const BASE_ENV: PagesProxyEnv = {
  BACKEND_ORIGIN: 'https://mahbere-api.example.onrender.com',
  PROXY_TIMEOUT_MS: '5000',
};

function makeContext(
  url: string,
  init: RequestInit & { duplex?: 'half' } = {},
  env: PagesProxyEnv = BASE_ENV,
) {
  return {
    request: new Request(url, init),
    env,
    params: { path: [] },
  };
}

describe('Cloudflare Pages Same-Origin /api/* Proxy Function', () => {
  it('resolves BACKEND_ORIGIN accurately while preserving paths and query parameters', () => {
    expect(
      resolveBackendTargetUrl(
        'https://mahbere.pages.dev/api/public/content?category=NEWS&limit=5',
        '"https://api.onrender.com/"',
      ).toString(),
    ).toBe('https://api.onrender.com/api/public/content?category=NEWS&limit=5');

    expect(() =>
      resolveBackendTargetUrl('https://mahbere.pages.dev/api/health', ''),
    ).toThrow(/BACKEND_ORIGIN is not configured/);

    expect(() =>
      resolveBackendTargetUrl(
        'https://mahbere.pages.dev/api/health',
        'ftp://api.onrender.com',
      ),
    ).toThrow(/http or https/);
  });

  it('forwards GET, POST, PUT, PATCH, DELETE methods, query params, JSON bodies, Authorization, and Cookies', async () => {
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const) {
      const payload =
        method === 'GET' ? undefined : JSON.stringify({ method, amount: 500 });

      const mockFetch = vi.fn<typeof fetch>(async (input, init) => {
        expect(String(input)).toBe(
          'https://mahbere-api.example.onrender.com/api/deacon/mewacho?year=2019&month=4',
        );
        expect(init?.method).toBe(method);

        const hdrs = new Headers(init?.headers);
        expect(hdrs.get('authorization')).toBe('Bearer jwt-access-token');
        expect(hdrs.get('cookie')).toBe('mahbere_refresh_token=refresh-xyz');
        expect(hdrs.get('host')).toBeNull();
        expect(hdrs.get('x-internal-api-key')).toBeNull();

        if (payload) {
          expect(hdrs.get('content-type')).toBe('application/json');
          const forwardedBody = await new Response(init?.body).text();
          expect(forwardedBody).toBe(payload);
        } else {
          expect(init?.body).toBeUndefined();
        }

        return new Response(JSON.stringify({ ok: true, echoedMethod: method }), {
          status: method === 'POST' ? 201 : 200,
          headers: { 'Content-Type': 'application/json' },
        });
      });

      const res = await proxyApiRequest(
        makeContext(
          'https://mahbere.pages.dev/api/deacon/mewacho?year=2019&month=4',
          {
            method,
            headers: {
              Authorization: 'Bearer jwt-access-token',
              Cookie: 'mahbere_refresh_token=refresh-xyz',
              ...(payload ? { 'Content-Type': 'application/json' } : {}),
            },
            ...(payload ? { body: payload } : {}),
          },
        ),
        mockFetch,
      );

      expect(res.status).toBe(method === 'POST' ? 201 : 200);
      expect(await res.json()).toEqual({ ok: true, echoedMethod: method });
      expect(mockFetch).toHaveBeenCalledTimes(1);
    }
  });

  it('preserves single and multiple Set-Cookie headers verbatim without merging', async () => {
    const cookie1 =
      'mahbere_refresh_token=tok123; Path=/api/auth; Expires=Wed, 09 Dec 2026 12:00:00 GMT; HttpOnly; Secure; SameSite=Lax';
    const cookie2 =
      'mahbere_csrf_hint=abc; Path=/; Expires=Wed, 09 Dec 2026 12:00:00 GMT; Secure; SameSite=Lax';

    const mockFetch = vi.fn<typeof fetch>(async () => {
      const headers = new Headers({
        'Content-Type': 'application/json',
      });
      headers.append('Set-Cookie', cookie1);
      headers.append('Set-Cookie', cookie2);
      return new Response(JSON.stringify({ accessToken: 'acc-1' }), {
        status: 200,
        headers,
      });
    });

    const res = await proxyApiRequest(
      makeContext('https://mahbere.pages.dev/api/auth/refresh', {
        method: 'POST',
        headers: { Cookie: 'mahbere_refresh_token=old-tok' },
      }),
      mockFetch,
    );

    expect(res.status).toBe(200);
    expect(res.headers.getSetCookie()).toEqual([cookie1, cookie2]);
  });

  it('forwards HTTP errors transparently and returns 500/502/504 safely on misconfig, outage, or timeout', async () => {
    // 1. Misconfigured BACKEND_ORIGIN
    const misconfigRes = await proxyApiRequest(
      makeContext('https://mahbere.pages.dev/api/health', {}, {}),
      vi.fn<typeof fetch>(),
    );
    expect(misconfigRes.status).toBe(500);
    expect(await misconfigRes.json()).toMatchObject({
      error: {
        code: 'PROXY_MISCONFIGURED',
        message: expect.stringContaining('missing in this Cloudflare Pages environment'),
      },
    });

    const invalidOriginRes = await proxyApiRequest(
      makeContext(
        'https://mahbere.pages.dev/api/health',
        {},
        { BACKEND_ORIGIN: 'not-a-valid-url' },
      ),
      vi.fn<typeof fetch>(),
    );
    expect(invalidOriginRes.status).toBe(500);
    expect(await invalidOriginRes.json()).toMatchObject({
      error: {
        code: 'PROXY_MISCONFIGURED',
        message: expect.stringContaining('valid http or https URL'),
      },
    });

    // 2. Upstream HTTP 401/403/500 preserved verbatim
    const unauthorizedFetch = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Expired' } }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const unauthRes = await proxyApiRequest(
      makeContext('https://mahbere.pages.dev/api/auth/me'),
      unauthorizedFetch,
    );
    expect(unauthRes.status).toBe(401);
    expect(await unauthRes.json()).toEqual({
      error: { code: 'UNAUTHORIZED', message: 'Expired' },
    });

    // 3. Backend unreachable -> 502 without leaking BACKEND_ORIGIN
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const downFetch = vi.fn<typeof fetch>(async () => {
        throw new Error('ECONNREFUSED');
      });
      const downRes = await proxyApiRequest(
        makeContext('https://mahbere.pages.dev/api/public/overview'),
        downFetch,
      );
      expect(downRes.status).toBe(502);
      const downText = await downRes.text();
      expect(downText).toContain('BAD_GATEWAY');
      expect(downText).not.toContain(BASE_ENV.BACKEND_ORIGIN!);

      // 4. Backend timeout -> 504 GATEWAY_TIMEOUT
      const slowFetch = vi.fn<typeof fetch>((_url, init) => {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const err = new Error('The operation was aborted');
            err.name = 'AbortError';
            reject(err);
          });
        });
      });
      const timeoutRes = await proxyApiRequest(
        makeContext(
          'https://mahbere.pages.dev/api/public/overview',
          {},
          { ...BASE_ENV, PROXY_TIMEOUT_MS: '20' },
        ),
        slowFetch,
      );
      expect(timeoutRes.status).toBe(504);
      expect(await timeoutRes.json()).toMatchObject({
        error: { code: 'GATEWAY_TIMEOUT' },
      });
    } finally {
      errorSpy.mockRestore();
    }
  });

  describe('Live HTTP Wire Tests (Streaming, Range 206, Multipart, & Multi-Cookie)', () => {
    let server: http.Server;
    let originUrl: string;

    beforeAll(async () => {
      server = http.createServer((req, res) => {
        const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');

        if (reqUrl.pathname === '/api/auth/login' && req.method === 'POST') {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Set-Cookie', [
            'mahbere_refresh_token=live-tok; Path=/api/auth; HttpOnly; SameSite=Lax',
            'mahbere_session_hint=1; Path=/; SameSite=Lax',
          ]);
          res.statusCode = 200;
          res.end(JSON.stringify({ accessToken: 'live-access-jwt' }));
          return;
        }

        if (reqUrl.pathname === '/api/deacon/library/1/file') {
          const full = Buffer.from('0123456789ABCDEF');
          const range = req.headers.range;
          if (range === 'bytes=2-5') {
            const slice = full.subarray(2, 6);
            res.writeHead(206, {
              'Content-Type': 'audio/mpeg',
              'Accept-Ranges': 'bytes',
              'Content-Range': 'bytes 2-5/16',
              'Content-Length': String(slice.length),
            });
            res.end(slice);
            return;
          }
          res.writeHead(200, {
            'Content-Type': 'audio/mpeg',
            'Accept-Ranges': 'bytes',
            'Content-Disposition': 'inline; filename="hymn.mp3"',
          });
          res.write(full.subarray(0, 8));
          setTimeout(() => res.end(full.subarray(8)), 15);
          return;
        }

        if (reqUrl.pathname === '/api/deacon/mewacho' && req.method === 'POST') {
          const chunks: Buffer[] = [];
          req.on('data', (chunk: Buffer) => chunks.push(chunk));
          req.on('end', () => {
            const body = Buffer.concat(chunks);
            res.writeHead(201, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                receivedBytes: body.byteLength,
                contentType: req.headers['content-type'] ?? null,
              }),
            );
          });
          return;
        }

        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { code: 'NOT_FOUND' } }));
      });

      await new Promise<void>((resolve) => {
        server.listen(0, '127.0.0.1', () => resolve());
      });
      const address = server.address();
      if (!address || typeof address === 'string') {
        throw new Error('Failed to bind local test HTTP server');
      }
      originUrl = `http://127.0.0.1:${address.port}`;
    });

    afterAll(async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    });

    it('proxies real multi-chunk streaming, Range 206, multipart binary uploads, and multiple Set-Cookie headers', async () => {
      const env: PagesProxyEnv = { BACKEND_ORIGIN: originUrl };

      // 1. Multiple Set-Cookie headers over real HTTP
      const loginRes = await onRequest(
        makeContext('https://mahbere.pages.dev/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'a@b.c', password: 'secret' }),
        }, env),
      );
      expect(loginRes.status).toBe(200);
      expect(loginRes.headers.getSetCookie()).toEqual([
        'mahbere_refresh_token=live-tok; Path=/api/auth; HttpOnly; SameSite=Lax',
        'mahbere_session_hint=1; Path=/; SameSite=Lax',
      ]);

      // 2. Range 206 partial audio/video request
      const rangeRes = await onRequest(
        makeContext(
          'https://mahbere.pages.dev/api/deacon/library/1/file',
          { headers: { Range: 'bytes=2-5' } },
          env,
        ),
      );
      expect(rangeRes.status).toBe(206);
      expect(rangeRes.headers.get('accept-ranges')).toBe('bytes');
      expect(rangeRes.headers.get('content-range')).toBe('bytes 2-5/16');
      expect(await rangeRes.text()).toBe('2345');

      // 3. Full chunked streaming response
      const streamRes = await onRequest(
        makeContext('https://mahbere.pages.dev/api/deacon/library/1/file', {}, env),
      );
      expect(streamRes.status).toBe(200);
      expect(streamRes.headers.get('content-disposition')).toBe(
        'inline; filename="hymn.mp3"',
      );
      expect(await streamRes.text()).toBe('0123456789ABCDEF');

      // 4. Multipart form-data receipt/library upload without corruption
      const form = new FormData();
      form.append('amount', '200');
      form.append(
        'receipt',
        new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])], {
          type: 'image/png',
        }),
        'receipt.png',
      );
      const uploadRes = await onRequest(
        makeContext(
          'https://mahbere.pages.dev/api/deacon/mewacho',
          { method: 'POST', body: form },
          env,
        ),
      );
      expect(uploadRes.status).toBe(201);
      const uploadJson = (await uploadRes.json()) as {
        receivedBytes: number;
        contentType: string;
      };
      expect(uploadJson.receivedBytes).toBeGreaterThan(50);
      expect(uploadJson.contentType).toContain('multipart/form-data; boundary=');
    });
  });

  it('keeps Cloudflare Pages _routes.json and Workbox config compatible with SPA routes and non-HTML /api responses', async () => {
    const routesRaw = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'public', '_routes.json'),
      'utf8',
    );
    const routes = JSON.parse(routesRaw) as {
      version: number;
      include: string[];
      exclude: string[];
    };
    expect(routes).toEqual({
      version: 1,
      include: ['/api/*'],
      exclude: [],
    });

    const viteConfigRaw = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'vite.config.ts'),
      'utf8',
    );
    expect(viteConfigRaw).toContain('navigateFallbackDenylist: [/^\\/api\\//]');
    expect(viteConfigRaw).toContain("handler: 'NetworkOnly'");
  });

  it('forwards POST /api/auth/refresh through root functions/api/[[path]].ts without returning 405', async () => {
    const rootProxy = await import('../../../functions/api/[[path]].js');
    expect(typeof rootProxy.onRequest).toBe('function');

    const mockFetch = vi.fn<typeof fetch>(async (input, init) => {
      expect(String(input)).toBe(
        'https://mahbere-api.example.onrender.com/api/auth/refresh',
      );
      expect(init?.method).toBe('POST');
      const hdrs = new Headers(init?.headers);
      expect(hdrs.get('cookie')).toBe('mahbere_refresh_token=live-cookie');

      const outHeaders = new Headers({ 'Content-Type': 'application/json' });
      outHeaders.append(
        'Set-Cookie',
        'mahbere_refresh_token=rotated-cookie; Path=/api/auth; HttpOnly; Secure; SameSite=Lax',
      );
      return new Response(JSON.stringify({ accessToken: 'new-jwt' }), {
        status: 200,
        headers: outHeaders,
      });
    });

    const originalFetch = globalThis.fetch;
    globalThis.fetch = mockFetch;
    try {
      const res = await rootProxy.onRequest(
        makeContext('https://saint-stephen-mahbere.pages.dev/api/auth/refresh', {
          method: 'POST',
          headers: { Cookie: 'mahbere_refresh_token=live-cookie' },
        }),
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ accessToken: 'new-jwt' });
      expect(res.headers.getSetCookie()).toEqual([
        'mahbere_refresh_token=rotated-cookie; Path=/api/auth; HttpOnly; Secure; SameSite=Lax',
      ]);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('proxies populated daily-liturgical from BACKEND_API_URL and falls back to EOTCDevAPI monthly JSON when backend is offline or empty', async () => {
    // 1. Populated backend response is returned directly
    const populatedFetch = vi.fn<typeof fetch>(async (input) => {
      expect(String(input)).toBe(
        'https://mahbere-api.example.com/api/public/daily-liturgical?date=2019-04-01',
      );
      return new Response(
        JSON.stringify({
          dateInfo: { ethiopianYear: 2019, ethiopianMonth: 4, ethiopianDay: 1 },
          isToday: false,
          source: 'YEAR_OVERRIDE',
          reading: {
            id: 'override-1',
            ethiopianMonth: 4,
            ethiopianDay: 1,
            ethiopianYear: 2019,
            metasebiyaAmharic: 'Admin Override',
            misbakGeEz: 'መዝ· ፻፬',
            misbakAmharic: 'ምስባክ',
            synaxariumTitle: 'ስንክሳር',
            synaxariumSummary: 'Admin Synaxarium',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const backendRes = await handleDailyLiturgicalRequest(
      {
        request: new Request(
          'https://saint-stephen-mahbere.pages.dev/api/public/daily-liturgical?date=2019-04-01',
        ),
        env: { BACKEND_API_URL: 'https://mahbere-api.example.com' },
        params: {},
      },
      populatedFetch,
    );
    expect(backendRes.status).toBe(200);
    const backendJson = (await backendRes.json()) as any;
    expect(backendJson.source).toBe('YEAR_OVERRIDE');
    expect(backendJson.reading.misbakGeEz).toBe('መዝ· ፻፬');

    // 2. Backend unreachable -> falls back directly to EOTCDevAPI Gitsawe + Sinksar JSON with CF cacheTtl 43200
    const fallbackFetch = vi.fn<typeof fetch>(async (input, init: any) => {
      const url = String(input);
      if (url.startsWith('https://mahbere-api.example.com/')) {
        throw new Error('Cold start timeout');
      }
      if (url.includes('/gitsawe/04-tahsas.json')) {
        expect(init?.cf?.cacheTtl).toBe(43200);
        return new Response(
          JSON.stringify({
            days: [
              {
                day_number: '፩',
                commemoration: 'ኤልያስ ወናቡቴ ።',
                services: {
                  ዘቅዳሴ: {
                    ምስባክ: {
                      book: 'መዝ·',
                      chapter_verse: '፻፬ ቍ· ፲፬ – ፲፭',
                      verses: ['ወገሠጸ ነገሥተ በእንቲአሆሙ ።', 'ኢትግሥሡ መሲሐንየ ።'],
                    },
                    ወንጌል: {
                      book: 'ሉቃስ',
                      chapter_verse: 'ም· ፬ ቍ· ፳፭ – ፵፫',
                      incipit: 'አማን እብለክሙ ብዙኃት ።',
                    },
                    ቅዳሴ: 'ዘእግዝእትነ ።',
                  },
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/sinksar/4.json')) {
        expect(init?.cf?.cacheTtl).toBe(43200);
        return new Response(
          JSON.stringify({
            days: [
              {
                day: 1,
                entries: [
                  {
                    title: 'ስንክሳር ዘወርኀ ታኅሣሥ — ነቢይ ኤልያስ',
                    text: 'በዚችም በታኅሣሥ አንድ ቀን ነቢይ ኤልያስ የተገለጠበት ነው ።',
                  },
                ],
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('', { status: 404 });
    });

    const edgeRes = await handleDailyLiturgicalRequest(
      {
        request: new Request(
          'https://saint-stephen-mahbere.pages.dev/api/public/daily-liturgical?date=2019-04-01',
        ),
        env: { VITE_API_BASE_URL: 'https://mahbere-api.example.com' },
        params: {},
      },
      fallbackFetch,
    );
    expect(edgeRes.status).toBe(200);
    const edgeJson = (await edgeRes.json()) as any;
    expect(edgeJson.source).toBe('EXTERNAL_API');
    expect(edgeJson.ethiopianDateFormatted).toContain('ታኅሣሥ');
    expect(edgeJson.commemoration).toContain('ኤልያስ');
    expect(edgeJson.fastingLabelAm).toContain('ጾመ ነቢያት');
    expect(edgeJson.misbakGeEz).toContain('መዝ· ፻፬ ቍ· ፲፬ – ፲፭');
    expect(edgeJson.misbakAmharic).toContain('ሉቃስ');
    expect(edgeJson.synaxariumTitle).toContain('ነቢይ ኤልያስ');
    expect(edgeJson.synaxariumSummary).toContain('ነቢይ ኤልያስ የተገለጠበት ነው');
    expect(edgeJson.reading.misbakGeEz).toBe(edgeJson.misbakGeEz);
    expect(edgeJson.dateInfo.ethiopianMonth).toBe(4);
    expect(edgeJson.dateInfo.ethiopianDay).toBe(1);

    // 3. Rejects invalid dates and non-GET methods cleanly
    const badDateRes = await handleDailyLiturgicalRequest({
      request: new Request(
        'https://saint-stephen-mahbere.pages.dev/api/public/daily-liturgical?date=invalid',
      ),
      env: {},
      params: {},
    });
    expect(badDateRes.status).toBe(400);

    const badMethodRes = await handleDailyLiturgicalRequest({
      request: new Request(
        'https://saint-stephen-mahbere.pages.dev/api/public/daily-liturgical',
        { method: 'POST' },
      ),
      env: {},
      params: {},
    });
    expect(badMethodRes.status).toBe(405);
  });

  it('dispatches /api/public/daily-liturgical, /api/* proxy, and static ASSETS cleanly from Worker entrypoint', async () => {
    const assetsFetch = vi.fn(async () => new Response('SPA HTML', { status: 200 }));

    // Static / SPA request -> ASSETS.fetch
    const spaRes = await workerEntry.fetch(
      new Request('https://saint-stephen-mahbere.workers.dev/about'),
      { ASSETS: { fetch: assetsFetch } },
    );
    expect(assetsFetch).toHaveBeenCalledTimes(1);
    expect(await spaRes.text()).toBe('SPA HTML');

    // /api/health without BACKEND_ORIGIN -> JSON 500 error (not SPA HTML)
    const apiRes = await workerEntry.fetch(
      new Request('https://saint-stephen-mahbere.workers.dev/api/health'),
      { ASSETS: { fetch: assetsFetch } },
    );
    expect(apiRes.status).toBe(500);
    expect(assetsFetch).toHaveBeenCalledTimes(1);

    // /api/public/daily-liturgical with invalid date -> 400 JSON from daily-liturgical handler
    const litRes = await workerEntry.fetch(
      new Request(
        'https://saint-stephen-mahbere.workers.dev/api/public/daily-liturgical?date=bad',
      ),
      { ASSETS: { fetch: assetsFetch } },
    );
    expect(litRes.status).toBe(400);
    expect(assetsFetch).toHaveBeenCalledTimes(1);
  });

  it('exposes root /functions Pages handlers and SPA _redirects cleanly for Cloudflare Pages builds from /', () => {
    const repoRoot = path.resolve(FRONTEND_ROOT, '..', '..');
    const rootCatchAll = fs.readFileSync(
      path.join(repoRoot, 'functions', 'api', '[[path]].ts'),
      'utf8',
    );
    expect(rootCatchAll).toContain('onRequest');

    const rootLiturgical = fs.readFileSync(
      path.join(repoRoot, 'functions', 'api', 'public', 'daily-liturgical.ts'),
      'utf8',
    );
    expect(rootLiturgical).toContain('onRequest');

    const redirects = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'public', '_redirects'),
      'utf8',
    );
    expect(redirects.trim()).toBe('/* /index.html 200');
  });
});

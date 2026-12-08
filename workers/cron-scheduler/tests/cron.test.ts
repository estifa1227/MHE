import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import workerDefault, {
  handleScheduledEvent,
  resolveBackendCronUrl,
  resolveJobsForCron,
  type WorkerCronEnv,
} from '../src/index.js';

const BASE_ENV: WorkerCronEnv = {
  BACKEND_URL: 'https://mahbere-estifanos-api.onrender.com',
  BOT_INTERNAL_API_KEY: 'internal-api-key-minimum-32-characters-1234',
  BOT_HMAC_SECRET: 'internal-hmac-secret-minimum-32-characters-12',
  BACKEND_TIMEOUT_MS: '5000',
  CRON_EXECUTION_ENABLED: 'true',
};

describe('Cloudflare Cron Scheduler Worker', () => {
  it('maps each cron expression to the exact backend jobs and normalizes URLs', () => {
    expect(resolveJobsForCron('* * * * *')).toEqual([
      {
        jobName: 'telegram-dispatch',
        path: '/api/internal/cron/telegram-dispatch',
      },
    ]);
    expect(resolveJobsForCron('*/15 * * * *')).toEqual([
      {
        jobName: 'zikr-reminders',
        path: '/api/internal/cron/zikr-reminders',
      },
      {
        jobName: 'mewacho-overdue',
        path: '/api/internal/cron/mewacho-overdue',
      },
    ]);
    expect(resolveJobsForCron('0 * * * *')).toEqual([]);

    expect(
      resolveBackendCronUrl(
        'https://api.example.com/',
        '/api/internal/cron/telegram-dispatch',
      ).toString(),
    ).toBe('https://api.example.com/api/internal/cron/telegram-dispatch');
    expect(
      resolveBackendCronUrl(
        'https://api.example.com/api/',
        '/api/internal/cron/zikr-reminders',
      ).toString(),
    ).toBe('https://api.example.com/api/internal/cron/zikr-reminders');
  });

  it('pauses execution safely when CRON_EXECUTION_ENABLED is false', async () => {
    const mockFetcher = vi.fn<typeof fetch>();
    const summary = await handleScheduledEvent(
      { cron: '* * * * *', scheduledTime: 1700000000000 },
      { ...BASE_ENV, CRON_EXECUTION_ENABLED: 'false' },
      mockFetcher,
    );

    expect(summary).toEqual({
      cron: '* * * * *',
      executed: false,
      skippedReason: 'EXECUTION_DISABLED',
      hasFailures: false,
      results: [],
    });
    expect(mockFetcher).not.toHaveBeenCalled();
  });

  it('routes * * * * * and */15 * * * * with valid HMAC-SHA256 signatures and handles skipped locks', async () => {
    const seenPaths: string[] = [];
    const mockFetcher = vi.fn<typeof fetch>(async (input, init) => {
      const url = new URL(String(input));
      seenPaths.push(url.pathname);
      expect(init?.method).toBe('POST');

      const rawBody = String(init?.body ?? '');
      const hdrs = new Headers(init?.headers);
      expect(hdrs.get('x-internal-api-key')).toBe(BASE_ENV.BOT_INTERNAL_API_KEY);
      const ts = hdrs.get('x-timestamp')!;
      const sig = hdrs.get('x-signature')!;

      const expectedSig = crypto
        .createHmac('sha256', BASE_ENV.BOT_HMAC_SECRET)
        .update(`${ts}.POST.${url.pathname}${url.search}.${rawBody}`)
        .digest('hex');
      expect(sig).toBe(expectedSig);

      if (url.pathname.endsWith('mewacho-overdue')) {
        return new Response(
          JSON.stringify({ ok: true, skipped: true, reason: 'LOCKED' }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ ok: true, skipped: false }), {
        status: 200,
      });
    });

    const minuteSummary = await handleScheduledEvent(
      { cron: '* * * * *', scheduledTime: 1700000060000 },
      BASE_ENV,
      mockFetcher,
    );
    expect(minuteSummary.executed).toBe(true);
    expect(minuteSummary.hasFailures).toBe(false);
    expect(minuteSummary.results).toHaveLength(1);
    expect(minuteSummary.results[0]?.outcome).toBe('ok');

    const quarterSummary = await handleScheduledEvent(
      { cron: '*/15 * * * *', scheduledTime: 1700000900000 },
      BASE_ENV,
      mockFetcher,
    );
    expect(quarterSummary.executed).toBe(true);
    expect(quarterSummary.hasFailures).toBe(false);
    expect(quarterSummary.results.map((r) => r.outcome)).toEqual([
      'ok',
      'skipped',
    ]);
    expect(seenPaths[0]).toBe('/api/internal/cron/telegram-dispatch');
    expect(new Set(seenPaths)).toEqual(
      new Set([
        '/api/internal/cron/telegram-dispatch',
        '/api/internal/cron/zikr-reminders',
        '/api/internal/cron/mewacho-overdue',
      ]),
    );
  });

  it('handles auth/backend failures, timeouts, unknown crons, and never logs secrets', async () => {
    const logSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      const authFailFetcher = vi.fn<typeof fetch>(async () =>
        new Response('Unauthorized', { status: 401 }),
      );
      const authFailRes = await handleScheduledEvent(
        { cron: '* * * * *' },
        BASE_ENV,
        authFailFetcher,
      );
      expect(authFailRes.hasFailures).toBe(true);
      expect(authFailRes.results[0]).toMatchObject({
        jobName: 'telegram-dispatch',
        outcome: 'http_error',
        status: 401,
      });

      const netFailFetcher = vi.fn<typeof fetch>(async () => {
        throw new Error('connect ECONNREFUSED');
      });
      const netFailRes = await handleScheduledEvent(
        { cron: '* * * * *' },
        BASE_ENV,
        netFailFetcher,
      );
      expect(netFailRes.hasFailures).toBe(true);
      expect(netFailRes.results[0]?.outcome).toBe('network_error');

      const timeoutFetcher = vi.fn<typeof fetch>((_url, init) => {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const err = new Error('The operation was aborted');
            err.name = 'AbortError';
            reject(err);
          });
        });
      });
      const timeoutRes = await handleScheduledEvent(
        { cron: '* * * * *' },
        { ...BASE_ENV, BACKEND_TIMEOUT_MS: '20' },
        timeoutFetcher,
      );
      expect(timeoutRes.hasFailures).toBe(true);
      expect(timeoutRes.results[0]?.outcome).toBe('timeout');

      const unknownCronRes = await handleScheduledEvent(
        { cron: '0 0 * * *' },
        BASE_ENV,
        authFailFetcher,
      );
      expect(unknownCronRes.skippedReason).toBe('UNKNOWN_CRON');
      expect(unknownCronRes.hasFailures).toBe(true);

      const misconfiguredRes = await handleScheduledEvent(
        { cron: '* * * * *' },
        { ...BASE_ENV, BOT_HMAC_SECRET: '' },
        authFailFetcher,
      );
      expect(misconfiguredRes.skippedReason).toBe('WORKER_MISCONFIGURED');

      const loggedText = JSON.stringify(logSpy.mock.calls);
      expect(loggedText).not.toContain(BASE_ENV.BOT_HMAC_SECRET);
      expect(loggedText).not.toContain(BASE_ENV.BOT_INTERNAL_API_KEY);
    } finally {
      logSpy.mockRestore();
    }
  });

  it('disables public HTTP triggers and executes scheduled handler via waitUntil', async () => {
    const httpRes = workerDefault.fetch();
    expect(httpRes.status).toBe(403);

    const pending: Promise<unknown>[] = [];
    workerDefault.scheduled(
      { cron: '* * * * *' },
      { ...BASE_ENV, CRON_EXECUTION_ENABLED: 'false' },
      { waitUntil: (p) => pending.push(p) },
    );
    expect(pending).toHaveLength(1);
    await expect(pending[0]).resolves.toBeUndefined();
  });
});

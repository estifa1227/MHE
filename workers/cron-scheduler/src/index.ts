export interface WorkerCronEnv {
  BACKEND_URL: string;
  BOT_INTERNAL_API_KEY: string;
  BOT_HMAC_SECRET: string;
  BACKEND_TIMEOUT_MS?: string;
  CRON_EXECUTION_ENABLED?: string;
}

export interface ScheduledControllerLike {
  cron: string;
  scheduledTime?: number;
}

export interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
}

export type CronJobName =
  | 'telegram-dispatch'
  | 'zikr-reminders'
  | 'mewacho-overdue';

export interface CronJobSpec {
  jobName: CronJobName;
  path:
    | '/api/internal/cron/telegram-dispatch'
    | '/api/internal/cron/zikr-reminders'
    | '/api/internal/cron/mewacho-overdue';
}

export interface CronJobExecutionResult {
  jobName: CronJobName;
  path: string;
  outcome: 'ok' | 'skipped' | 'timeout' | 'http_error' | 'network_error';
  status?: number;
  skipped?: boolean;
  reason?: string;
  durationMs: number;
}

export interface ScheduledExecutionSummary {
  cron: string;
  executed: boolean;
  skippedReason?:
    | 'EXECUTION_DISABLED'
    | 'WORKER_MISCONFIGURED'
    | 'UNKNOWN_CRON';
  hasFailures: boolean;
  results: CronJobExecutionResult[];
}

const DEFAULT_BACKEND_TIMEOUT_MS = 45_000;
const textEncoder = new TextEncoder();

export const CRON_EXPRESSION_MAP: Readonly<Record<string, CronJobSpec[]>> = {
  '* * * * *': [
    {
      jobName: 'telegram-dispatch',
      path: '/api/internal/cron/telegram-dispatch',
    },
  ],
  '*/15 * * * *': [
    {
      jobName: 'zikr-reminders',
      path: '/api/internal/cron/zikr-reminders',
    },
    {
      jobName: 'mewacho-overdue',
      path: '/api/internal/cron/mewacho-overdue',
    },
  ],
};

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

export function resolveJobsForCron(cron: string): CronJobSpec[] {
  return CRON_EXPRESSION_MAP[cron.trim()] ?? [];
}

export function resolveBackendCronUrl(rawBaseUrl: string, jobPath: string): URL {
  const parsed = new URL(rawBaseUrl.trim());
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('BACKEND_URL must use http or https');
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  const normalizedJobPath = jobPath.startsWith('/') ? jobPath : `/${jobPath}`;
  if (cleanPath.endsWith('/api') && normalizedJobPath.startsWith('/api/')) {
    parsed.pathname = `${cleanPath}${normalizedJobPath.slice(4)}`;
  } else {
    parsed.pathname = `${cleanPath}${normalizedJobPath}`;
  }
  return parsed;
}

export async function signInternalCronRequest(params: {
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

async function invokeBackendCronJob(params: {
  job: CronJobSpec;
  cron: string;
  scheduledTime: number;
  env: WorkerCronEnv;
  timeoutMs: number;
  fetcher: typeof fetch;
}): Promise<CronJobExecutionResult> {
  const startedAt = Date.now();
  const targetUrl = resolveBackendCronUrl(params.env.BACKEND_URL, params.job.path);
  const originalUrl = `${targetUrl.pathname}${targetUrl.search}`;
  const rawBody = JSON.stringify({
    trigger: 'cloudflare-cron',
    cron: params.cron,
    job: params.job.jobName,
    scheduledTime: params.scheduledTime,
  });

  const timestamp = String(Date.now());
  const signature = await signInternalCronRequest({
    timestamp,
    method: 'POST',
    originalUrl,
    rawBody,
    hmacSecret: params.env.BOT_HMAC_SECRET.trim(),
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs);

  let response: Response;
  try {
    response = await params.fetcher(targetUrl.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-internal-api-key': params.env.BOT_INTERNAL_API_KEY.trim(),
        'x-timestamp': timestamp,
        'x-signature': signature,
        'x-cron-source': `cloudflare-cron:${params.job.jobName}`,
      },
      body: rawBody,
      signal: controller.signal,
    });
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const isAbort =
      error instanceof Error &&
      (error.name === 'AbortError' ||
        error.message.toLowerCase().includes('abort'));
    if (isAbort) {
      console.error('Cron job request timed out', {
        jobName: params.job.jobName,
        timeoutMs: params.timeoutMs,
        durationMs,
      });
      return {
        jobName: params.job.jobName,
        path: params.job.path,
        outcome: 'timeout',
        durationMs,
      };
    }

    console.error('Cron job backend network error', {
      jobName: params.job.jobName,
      durationMs,
    });
    return {
      jobName: params.job.jobName,
      path: params.job.path,
      outcome: 'network_error',
      durationMs,
    };
  } finally {
    clearTimeout(timer);
  }

  const durationMs = Date.now() - startedAt;
  if (!response.ok) {
    console.error('Cron job backend returned non-OK status', {
      jobName: params.job.jobName,
      status: response.status,
      durationMs,
    });
    return {
      jobName: params.job.jobName,
      path: params.job.path,
      outcome: 'http_error',
      status: response.status,
      durationMs,
    };
  }

  const data = (await response.json().catch(() => ({}))) as {
    skipped?: boolean;
    reason?: string;
  };

  if (data.skipped) {
    console.log('Cron job skipped cleanly', {
      jobName: params.job.jobName,
      reason: data.reason ?? 'LOCKED',
      durationMs,
    });
    return {
      jobName: params.job.jobName,
      path: params.job.path,
      outcome: 'skipped',
      status: response.status,
      skipped: true,
      reason: data.reason ?? 'LOCKED',
      durationMs,
    };
  }

  console.log('Cron job completed', {
    jobName: params.job.jobName,
    status: response.status,
    durationMs,
  });
  return {
    jobName: params.job.jobName,
    path: params.job.path,
    outcome: 'ok',
    status: response.status,
    skipped: false,
    durationMs,
  };
}

export async function handleScheduledEvent(
  controller: ScheduledControllerLike,
  env: WorkerCronEnv,
  fetcher: typeof fetch = fetch,
): Promise<ScheduledExecutionSummary> {
  if (env.CRON_EXECUTION_ENABLED !== 'true') {
    console.log('Cron execution paused (CRON_EXECUTION_ENABLED != true)', {
      cron: controller.cron,
    });
    return {
      cron: controller.cron,
      executed: false,
      skippedReason: 'EXECUTION_DISABLED',
      hasFailures: false,
      results: [],
    };
  }

  const apiKey = env.BOT_INTERNAL_API_KEY?.trim() ?? '';
  const hmacSecret = env.BOT_HMAC_SECRET?.trim() ?? '';
  const rawBackendUrl = env.BACKEND_URL?.trim() ?? '';

  if (!apiKey || !hmacSecret || !rawBackendUrl) {
    console.error('Cron Worker missing required backend configuration', {
      cron: controller.cron,
    });
    return {
      cron: controller.cron,
      executed: false,
      skippedReason: 'WORKER_MISCONFIGURED',
      hasFailures: true,
      results: [],
    };
  }

  try {
    resolveBackendCronUrl(rawBackendUrl, '/api/internal/cron/telegram-dispatch');
  } catch {
    console.error('Cron Worker BACKEND_URL configuration is invalid', {
      cron: controller.cron,
    });
    return {
      cron: controller.cron,
      executed: false,
      skippedReason: 'WORKER_MISCONFIGURED',
      hasFailures: true,
      results: [],
    };
  }

  const jobs = resolveJobsForCron(controller.cron);
  if (jobs.length === 0) {
    console.error('Unrecognized cron expression received', {
      cron: controller.cron,
    });
    return {
      cron: controller.cron,
      executed: false,
      skippedReason: 'UNKNOWN_CRON',
      hasFailures: true,
      results: [],
    };
  }

  const timeoutMs = parseBoundedInt(
    env.BACKEND_TIMEOUT_MS,
    DEFAULT_BACKEND_TIMEOUT_MS,
    10,
    55_000,
  );
  const scheduledTime = controller.scheduledTime ?? Date.now();

  const results = await Promise.all(
    jobs.map((job) =>
      invokeBackendCronJob({
        job,
        cron: controller.cron,
        scheduledTime,
        env,
        timeoutMs,
        fetcher,
      }),
    ),
  );

  const hasFailures = results.some(
    (r) =>
      r.outcome === 'timeout' ||
      r.outcome === 'http_error' ||
      r.outcome === 'network_error',
  );

  return {
    cron: controller.cron,
    executed: true,
    hasFailures,
    results,
  };
}

export default {
  fetch(): Response {
    return new Response(
      JSON.stringify({ ok: false, error: 'HTTP_TRIGGER_DISABLED' }),
      {
        status: 403,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      },
    );
  },

  scheduled(
    controller: ScheduledControllerLike,
    env: WorkerCronEnv,
    ctx: ExecutionContextLike,
  ): void {
    ctx.waitUntil(
      (async () => {
        const summary = await handleScheduledEvent(controller, env);
        if (summary.hasFailures) {
          throw new Error(
            `One or more cron jobs failed for trigger "${controller.cron}"`,
          );
        }
      })(),
    );
  },
};

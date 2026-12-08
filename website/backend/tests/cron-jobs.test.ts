import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import {
  handleScheduledEvent,
  type WorkerCronEnv,
} from '../../../workers/cron-scheduler/src/index.js';

interface StoredSettingRow {
  key: string;
  value: unknown;
  description?: string | null;
  updatedAt: Date;
}

const systemSettingStore = new Map<string, StoredSettingRow>();

const mockUserFindMany = vi.fn();
const mockZikrFindMany = vi.fn();
const mockMewachoFindMany = vi.fn();
const mockNotificationFindMany = vi.fn();
const mockNotificationCreateMany = vi.fn();
const mockNotificationLogFindMany = vi.fn();
const mockNotificationLogCreateMany = vi.fn();
const mockCommitteeFindFirst = vi.fn();
const mockAuditCreate = vi.fn();

const mockSystemSetting = {
  findUnique: vi.fn(async ({ where }: { where: { key: string } }) => {
    return systemSettingStore.get(where.key) ?? null;
  }),
  findMany: vi.fn(async ({ where }: { where?: { key?: { in?: string[] } } }) => {
    const keys = where?.key?.in;
    const rows = Array.from(systemSettingStore.values());
    return keys ? rows.filter((r) => keys.includes(r.key)) : rows;
  }),
  create: vi.fn(
    async ({
      data,
    }: {
      data: { key: string; value: unknown; description?: string };
    }) => {
      if (systemSettingStore.has(data.key)) {
        throw Object.assign(new Error('Unique constraint failed'), {
          code: 'P2002',
        });
      }
      const row: StoredSettingRow = {
        key: data.key,
        value: data.value,
        description: data.description ?? null,
        updatedAt: new Date(),
      };
      systemSettingStore.set(data.key, row);
      return row;
    },
  ),
  updateMany: vi.fn(
    async ({
      where,
      data,
    }: {
      where: { key: string; updatedAt?: Date };
      data: { value: unknown };
    }) => {
      const existing = systemSettingStore.get(where.key);
      if (!existing) return { count: 0 };
      if (
        where.updatedAt &&
        existing.updatedAt.getTime() !== where.updatedAt.getTime()
      ) {
        return { count: 0 };
      }
      // Advance updatedAt by at least 1ms so sequential CAS tokens differ deterministically
      const nextTime = Math.max(Date.now(), existing.updatedAt.getTime() + 1);
      systemSettingStore.set(where.key, {
        ...existing,
        value: data.value,
        updatedAt: new Date(nextTime),
      });
      return { count: 1 };
    },
  ),
};

const mockTx = {
  notification: { createMany: mockNotificationCreateMany },
  notificationLog: { createMany: mockNotificationLogCreateMany },
  auditLog: { create: mockAuditCreate },
};

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    systemSetting: mockSystemSetting,
    user: { findMany: mockUserFindMany },
    zikrTeraEvent: { findMany: mockZikrFindMany },
    mewachoContribution: { findMany: mockMewachoFindMany },
    notification: {
      findMany: mockNotificationFindMany,
      createMany: mockNotificationCreateMany,
    },
    notificationLog: {
      findMany: mockNotificationLogFindMany,
      createMany: mockNotificationLogCreateMany,
    },
    yearlyCommitteeAssignment: { findFirst: mockCommitteeFindFirst },
    auditLog: { create: mockAuditCreate },
    $transaction: vi.fn((cb: (tx: typeof mockTx) => Promise<unknown>) =>
      cb(mockTx),
    ),
    $disconnect: vi.fn(),
  },
}));

describe('Phase 6B Backend Internal Cron Endpoints & Distributed Locking', () => {
  const internalKey = 'test_bot_internal_api_key_min_32_characters';
  const hmacSecret = 'test_bot_hmac_secret_minimum_32_characters';

  const workerEnv: WorkerCronEnv = {
    BACKEND_URL: 'https://api.mahbere.local',
    BOT_INTERNAL_API_KEY: internalKey,
    BOT_HMAC_SECRET: hmacSecret,
    BACKEND_TIMEOUT_MS: '5000',
    CRON_EXECUTION_ENABLED: 'true',
  };

  let sentTelegramMessages: Array<{ chat_id: number | string; text: string }> =
    [];

  beforeAll(() => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL =
      'postgresql://test_user:test_pass@localhost:5432/test_db?schema=public';
    process.env.JWT_ACCESS_SECRET =
      'test_access_secret_minimum_32_characters_long';
    process.env.JWT_REFRESH_SECRET =
      'test_refresh_secret_minimum_32_characters_long';
    process.env.BOT_INTERNAL_API_KEY = internalKey;
    process.env.BOT_HMAC_SECRET = hmacSecret;
    process.env.TELEGRAM_BOT_TOKEN = '123456:TEST_CRON_BOT_TOKEN';
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    systemSettingStore.clear();
    sentTelegramMessages = [];
    mockUserFindMany.mockResolvedValue([]);
    mockZikrFindMany.mockResolvedValue([]);
    mockMewachoFindMany.mockResolvedValue([]);
    mockNotificationFindMany.mockResolvedValue([]);
    mockNotificationCreateMany.mockResolvedValue({ count: 0 });
    mockNotificationLogFindMany.mockResolvedValue([]);
    mockNotificationLogCreateMany.mockResolvedValue({ count: 0 });

    const {
      resetTelegramWebhookStateForTests,
      setTelegramWebhookBotConfiguratorForTests,
    } = await import('../src/services/telegramWebhook.service.js');
    resetTelegramWebhookStateForTests();
    setTelegramWebhookBotConfiguratorForTests((bot) => {
      bot.botInfo = {
        id: 999002,
        is_bot: true,
        first_name: 'MahbereCronBot',
        username: 'mahbere_cron_test_bot',
        can_join_groups: true,
        can_read_all_group_messages: false,
        supports_inline_queries: false,
        can_connect_to_business: false,
        has_main_web_app: false,
      };
      bot.api.config.use(async (_prev, method, payload) => {
        if (method === 'sendMessage') {
          const p = payload as { chat_id: number | string; text: string };
          sentTelegramMessages.push({ chat_id: p.chat_id, text: p.text });
          return {
            ok: true,
            result: {
              message_id: sentTelegramMessages.length,
              date: Math.floor(Date.now() / 1000),
              chat: { id: Number(p.chat_id), type: 'private' },
              text: p.text,
            },
          } as never;
        }
        return { ok: true, result: true } as never;
      });
    });
  });

  afterEach(async () => {
    process.env.TELEGRAM_BOT_TOKEN = '123456:TEST_CRON_BOT_TOKEN';
    const { resetTelegramWebhookStateForTests } = await import(
      '../src/services/telegramWebhook.service.js'
    );
    resetTelegramWebhookStateForTests();
  });

  function createCronSupertestFetch(
    app: ReturnType<typeof import('../src/app.js').createApp>,
  ): typeof fetch {
    return async (input, init) => {
      const target = new URL(String(input));
      const reqHeaders = new Headers(init?.headers);
      const res = await request(app)
        .post(`${target.pathname}${target.search}`)
        .set(
          'Content-Type',
          reqHeaders.get('Content-Type') ?? 'application/json',
        )
        .set(
          'x-internal-api-key',
          reqHeaders.get('x-internal-api-key') ?? '',
        )
        .set('x-timestamp', reqHeaders.get('x-timestamp') ?? '')
        .set('x-signature', reqHeaders.get('x-signature') ?? '')
        .set('x-cron-source', reqHeaders.get('x-cron-source') ?? '')
        .send(String(init?.body ?? ''));

      return new Response(JSON.stringify(res.body), {
        status: res.status,
        headers: { 'Content-Type': 'application/json' },
      });
    };
  }

  it('rejects unauthenticated and invalid-HMAC requests on all cron endpoints (401)', async () => {
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    for (const endpoint of [
      '/api/internal/cron/telegram-dispatch',
      '/api/internal/cron/zikr-reminders',
      '/api/internal/cron/mewacho-overdue',
    ]) {
      const unauth = await request(app).post(endpoint).send({});
      expect(unauth.status).toBe(401);

      const badSig = await request(app)
        .post(endpoint)
        .set('x-internal-api-key', internalKey)
        .set('x-timestamp', String(Date.now()))
        .set('x-signature', '0'.repeat(64))
        .send({});
      expect(badSig.status).toBe(401);
    }
  });

  it('runs * * * * * telegram-dispatch and */15 * * * * reminder + mewacho jobs through signed Worker bridge', async () => {
    const { createApp } = await import('../src/app.js');
    const app = createApp();
    const bridge = createCronSupertestFetch(app);

    // Prepare 1 queued Mewacho SYSTEM notification for dispatch on * * * * *
    mockNotificationFindMany.mockResolvedValueOnce([
      {
        id: 'notif-cron-1',
        userId: 'u-deacon-1',
        dedupeKey: 'MEWACHO_OVERDUE_2019_4_u-deacon-1',
        titleAm: 'የመዋጮ ክፍያ ማሳሰቢያ',
        bodyAm: 'እባክዎ ወርኃዊ መዋጮ ይክፈሉ።',
        user: { telegramLink: { chatId: '777888' } },
      },
    ]);

    const dispatchSummary = await handleScheduledEvent(
      { cron: '* * * * *', scheduledTime: Date.now() },
      workerEnv,
      bridge,
    );
    expect(dispatchSummary.executed).toBe(true);
    expect(dispatchSummary.hasFailures).toBe(false);
    expect(dispatchSummary.results[0]?.outcome).toBe('ok');
    expect(sentTelegramMessages).toHaveLength(1);
    expect(sentTelegramMessages[0]?.chat_id).toBe('777888');
    expect(sentTelegramMessages[0]?.text).toContain('የመዋጮ ክፍያ ማሳሰቢያ');
    expect(mockNotificationLogCreateMany).toHaveBeenCalledTimes(1);

    // Run */15 * * * * triggering zikr-reminders + mewacho-overdue
    const quarterSummary = await handleScheduledEvent(
      { cron: '*/15 * * * *', scheduledTime: Date.now() },
      workerEnv,
      bridge,
    );
    expect(quarterSummary.executed).toBe(true);
    expect(quarterSummary.hasFailures).toBe(false);
    expect(quarterSummary.results).toHaveLength(2);
    expect(quarterSummary.results.every((r) => r.outcome === 'ok')).toBe(true);
  });

  it('prevents concurrent overlapping job execution and recovers safely from errors and expired locks', async () => {
    const {
      acquireDistributedJobLock,
      releaseDistributedJobLock,
      runWithDistributedJobLock,
    } = await import('../src/services/cronJob.service.js');

    let releaseFirstRun!: () => void;
    const firstRunGate = new Promise<void>((resolve) => {
      releaseFirstRun = resolve;
    });
    const executionCounter = vi.fn();

    // Start invocation 1 (holds lock until releaseFirstRun fires)
    const run1Promise = runWithDistributedJobLock(
      'telegram-dispatch',
      'worker-1',
      async () => {
        executionCounter('run-1');
        await firstRunGate;
        return { processed: 1 };
      },
    );

    // Wait a microtask so run1 has acquired the lock in systemSettingStore
    await Promise.resolve();
    await Promise.resolve();

    // Concurrent invocation 2 must skip without running
    const run2Res = await runWithDistributedJobLock(
      'telegram-dispatch',
      'worker-2',
      async () => {
        executionCounter('run-2');
        return { processed: 99 };
      },
    );
    expect(run2Res).toMatchObject({
      ok: true,
      skipped: true,
      reason: 'LOCKED',
      job: 'telegram-dispatch',
      holder: 'worker-1',
    });
    expect(executionCounter).toHaveBeenCalledTimes(1);

    // Complete run 1 cleanly
    releaseFirstRun();
    const run1Res = await run1Promise;
    expect(run1Res).toMatchObject({
      ok: true,
      skipped: false,
      processed: 1,
    });

    // Failure releases lock cleanly in finally so immediate retry succeeds
    await expect(
      runWithDistributedJobLock('zikr-reminders', 'worker-a', async () => {
        throw new Error('Transient DB blip');
      }),
    ).rejects.toThrow('Transient DB blip');

    const retryRes = await runWithDistributedJobLock(
      'zikr-reminders',
      'worker-b',
      async () => ({ recovered: true }),
    );
    expect(retryRes).toMatchObject({
      ok: true,
      skipped: false,
      recovered: true,
    });

    // Expired lock takeover & fencing (stale holder cannot unlock newer holder)
    const staleAcquisition = await acquireDistributedJobLock({
      jobName: 'mewacho-overdue',
      ttlMs: 1000,
      holder: 'crashed-worker',
      nowMs: 1_000_000,
    });
    expect(staleAcquisition.acquired).toBe(true);

    const recoveryAcquisition = await acquireDistributedJobLock({
      jobName: 'mewacho-overdue',
      ttlMs: 60_000,
      holder: 'healthy-worker',
      nowMs: 1_005_000, // after 1_001_000 expiry
    });
    expect(recoveryAcquisition.acquired).toBe(true);
    if (!staleAcquisition.acquired || !recoveryAcquisition.acquired) {
      throw new Error('Expected both acquisitions to succeed sequentially');
    }

    // Old worker wakes up and calls releaseDistributedJobLock(staleAcquisition.lockId)
    await releaseDistributedJobLock('mewacho-overdue', staleAcquisition.lockId);

    // Healthy worker's lock MUST still be held!
    const blockedWhileHealthyRuns = await acquireDistributedJobLock({
      jobName: 'mewacho-overdue',
      ttlMs: 60_000,
      holder: 'intruder-worker',
      nowMs: 1_010_000,
    });
    expect(blockedWhileHealthyRuns.acquired).toBe(false);
  });
});

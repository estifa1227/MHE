import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import {
  handleTelegramWebhookRequest,
  type WorkerEnv,
} from '../../../workers/telegram-webhook/src/index.js';

const mockUserFindUnique = vi.fn();
const mockLinkCodeFindUnique = vi.fn();
const mockLinkCodeUpdate = vi.fn();
const mockTelegramLinkFindUnique = vi.fn();
const mockTelegramLinkUpsert = vi.fn();
const mockZikrTeraFindFirst = vi.fn();
const mockAuditCreate = vi.fn();

const mockTx = {
  telegramLinkCode: {
    update: mockLinkCodeUpdate,
  },
  telegramLink: {
    upsert: mockTelegramLinkUpsert,
  },
  auditLog: {
    create: mockAuditCreate,
  },
};

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: mockUserFindUnique,
      findMany: vi.fn().mockResolvedValue([]),
    },
    telegramLinkCode: {
      findUnique: mockLinkCodeFindUnique,
    },
    telegramLink: {
      findUnique: mockTelegramLinkFindUnique,
    },
    zikrTeraEvent: {
      findFirst: mockZikrTeraFindFirst,
    },
    notificationLog: {
      findMany: vi.fn().mockResolvedValue([]),
      createMany: vi.fn(),
    },
    auditLog: {
      create: mockAuditCreate,
    },
    $transaction: vi.fn((cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
    $disconnect: vi.fn(),
  },
}));

describe('Backend Internal Telegram Webhook & Worker Integration', () => {
  const internalKey = 'test_bot_internal_api_key_min_32_characters';
  const hmacSecret = 'test_bot_hmac_secret_minimum_32_characters';
  const webhookSecret = 'test_telegram_webhook_secret_token_32chars';

  const workerEnv: WorkerEnv = {
    TELEGRAM_WEBHOOK_SECRET: webhookSecret,
    BACKEND_URL: 'https://api.mahbere.local',
    BOT_INTERNAL_API_KEY: internalKey,
    BOT_HMAC_SECRET: hmacSecret,
    BACKEND_TIMEOUT_MS: '5000',
  };

  let sentReplies: Array<{ chat_id: number | string; text: string }> = [];

  beforeAll(() => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL =
      'postgresql://test_user:test_pass@localhost:5432/test_db?schema=public';
    process.env.JWT_ACCESS_SECRET = 'test_access_secret_minimum_32_characters_long';
    process.env.JWT_REFRESH_SECRET =
      'test_refresh_secret_minimum_32_characters_long';
    process.env.BOT_INTERNAL_API_KEY = internalKey;
    process.env.BOT_HMAC_SECRET = hmacSecret;
    process.env.TELEGRAM_BOT_TOKEN = '123456:TEST_WEBHOOK_BOT_TOKEN';
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    sentReplies = [];
    const {
      resetTelegramWebhookStateForTests,
      setTelegramWebhookBotConfiguratorForTests,
    } = await import('../src/services/telegramWebhook.service.js');
    resetTelegramWebhookStateForTests();
    setTelegramWebhookBotConfiguratorForTests((bot) => {
      bot.botInfo = {
        id: 999001,
        is_bot: true,
        first_name: 'MahbereWebhookBot',
        username: 'mahbere_webhook_test_bot',
        can_join_groups: true,
        can_read_all_group_messages: false,
        supports_inline_queries: false,
        can_connect_to_business: false,
        has_main_web_app: false,
      };
      bot.api.config.use(async (_prev, method, payload) => {
        if (method === 'sendMessage') {
          const p = payload as { chat_id: number | string; text: string };
          sentReplies.push({ chat_id: p.chat_id, text: p.text });
          return {
            ok: true,
            result: {
              message_id: sentReplies.length,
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
    process.env.TELEGRAM_BOT_TOKEN = '123456:TEST_WEBHOOK_BOT_TOKEN';
    const { resetTelegramWebhookStateForTests } = await import(
      '../src/services/telegramWebhook.service.js'
    );
    resetTelegramWebhookStateForTests();
  });

  function createSupertestBridge(app: ReturnType<typeof import('../src/app.js').createApp>): typeof fetch {
    return async (input, init) => {
      const target = new URL(String(input));
      const reqHeaders = new Headers(init?.headers);
      const res = await request(app)
        .post(`${target.pathname}${target.search}`)
        .set('Content-Type', reqHeaders.get('Content-Type') ?? 'application/json')
        .set('x-internal-api-key', reqHeaders.get('x-internal-api-key') ?? '')
        .set('x-timestamp', reqHeaders.get('x-timestamp') ?? '')
        .set('x-signature', reqHeaders.get('x-signature') ?? '')
        .send(String(init?.body ?? ''));

      return new Response(JSON.stringify(res.body), {
        status: res.status,
        headers: { 'Content-Type': 'application/json' },
      });
    };
  }

  function makeTelegramUpdate(updateId: number, text: string, userId = 55555) {
    return JSON.stringify({
      update_id: updateId,
      message: {
        message_id: updateId,
        date: Math.floor(Date.now() / 1000),
        chat: { id: userId, type: 'private', first_name: 'Dawit' },
        from: { id: userId, is_bot: false, first_name: 'Dawit' },
        text,
        entities: text.startsWith('/')
          ? [{ offset: 0, length: text.split(' ')[0]!.length, type: 'bot_command' }]
          : [],
      },
    });
  }

  it('rejects unauthenticated and malformed calls to POST /api/internal/telegram/webhook', async () => {
    const { computeInternalBotSignature } = await import(
      '../src/middleware/internalBotAuth.js'
    );
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const unauth = await request(app)
      .post('/api/internal/telegram/webhook')
      .send({ update_id: 1 });
    expect(unauth.status).toBe(401);

    const badBody = JSON.stringify({ message: { text: '/start' } });
    const timestamp = String(Date.now());
    const signature = computeInternalBotSignature({
      timestamp,
      method: 'POST',
      originalUrl: '/api/internal/telegram/webhook',
      rawBody: badBody,
      secret: hmacSecret,
    });

    const malformed = await request(app)
      .post('/api/internal/telegram/webhook')
      .set('Content-Type', 'application/json')
      .set('x-internal-api-key', internalKey)
      .set('x-timestamp', timestamp)
      .set('x-signature', signature)
      .send(badBody);
    expect(malformed.status).toBe(400);
  });

  it('returns 503 if TELEGRAM_BOT_TOKEN is not configured on backend', async () => {
    const { computeInternalBotSignature } = await import(
      '../src/middleware/internalBotAuth.js'
    );
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const prevToken = process.env.TELEGRAM_BOT_TOKEN;
    process.env.TELEGRAM_BOT_TOKEN = '';
    try {
      const body = JSON.stringify({ update_id: 501 });
      const ts = String(Date.now());
      const sig = computeInternalBotSignature({
        timestamp: ts,
        method: 'POST',
        originalUrl: '/api/internal/telegram/webhook',
        rawBody: body,
        secret: hmacSecret,
      });

      const res = await request(app)
        .post('/api/internal/telegram/webhook')
        .set('Content-Type', 'application/json')
        .set('x-internal-api-key', internalKey)
        .set('x-timestamp', ts)
        .set('x-signature', sig)
        .send(body);
      expect(res.status).toBe(503);
    } finally {
      process.env.TELEGRAM_BOT_TOKEN = prevToken;
    }
  });

  it('processes Worker-forwarded /start, /help, /link, /status, /zikr commands and deduplicates repeat updates', async () => {
    const { sha256Hex } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();
    const bridgeFetch = createSupertestBridge(app);

    const postViaWorker = (body: string) =>
      handleTelegramWebhookRequest(
        new Request('https://mahbere-webhook.workers.dev/webhook', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Telegram-Bot-Api-Secret-Token': webhookSecret,
          },
          body,
        }),
        workerEnv,
        bridgeFetch,
      );

    // 1. /start (unlinked)
    mockTelegramLinkFindUnique.mockResolvedValueOnce(null);
    const startRes = await postViaWorker(makeTelegramUpdate(1001, '/start'));
    expect(startRes.status).toBe(200);
    expect(sentReplies[0]?.text).toContain('/link');

    // 2. /help
    const helpRes = await postViaWorker(makeTelegramUpdate(1002, '/help'));
    expect(helpRes.status).toBe(200);
    expect(sentReplies[1]?.text).toContain('/zikr');
    expect(sentReplies[1]?.text).toContain('/status');

    // 3. /link ABCD-2345
    const userId = '11111111-1111-4111-8111-111111111111';
    mockLinkCodeFindUnique.mockResolvedValueOnce({
      id: 'code-webhook-1',
      userId,
      codeHash: sha256Hex('ABCD2345'),
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
      user: {
        id: userId,
        fullName: 'Deacon Dawit',
        fullNameAm: 'ዲያቆን ዳዊት',
        title: null,
        titleAm: null,
        role: 'DEACON',
        status: 'APPROVED',
      },
    });
    mockTelegramLinkFindUnique.mockResolvedValueOnce(null);

    const linkBody = makeTelegramUpdate(1003, '/link ABCD-2345');
    const linkRes = await postViaWorker(linkBody);
    expect(linkRes.status).toBe(200);
    const linkJson = (await linkRes.json()) as Record<string, unknown>;
    expect(linkJson).toEqual({
      ok: true,
      forwarded: true,
      updateId: 1003,
      status: 'processed',
    });
    expect(sentReplies[2]?.text).toContain('በተሳካ ሁኔታ ተገናኝቷል');
    expect(mockTelegramLinkUpsert).toHaveBeenCalledTimes(1);

    // 4. Duplicate update_id=1003 is safely ignored without re-linking or replying
    const dupRes = await postViaWorker(linkBody);
    expect(dupRes.status).toBe(200);
    const dupJson = (await dupRes.json()) as Record<string, unknown>;
    expect(dupJson).toEqual({
      ok: true,
      forwarded: true,
      updateId: 1003,
      status: 'duplicate',
    });
    expect(mockTelegramLinkUpsert).toHaveBeenCalledTimes(1);
    expect(sentReplies).toHaveLength(3);

    // 5. /status (linked & approved)
    mockTelegramLinkFindUnique.mockResolvedValueOnce({
      isActive: true,
      user: {
        id: userId,
        fullName: 'Deacon Dawit',
        fullNameAm: 'ዲያቆን ዳዊት',
        title: null,
        titleAm: null,
        role: 'DEACON',
        status: 'APPROVED',
        telegramNotificationsEnabled: true,
      },
    });
    const statusRes = await postViaWorker(makeTelegramUpdate(1004, '/status'));
    expect(statusRes.status).toBe(200);
    expect(sentReplies[3]?.text).toContain('ዲ/ን ዳዊት');

    // 6. /zikr (upcoming event)
    mockTelegramLinkFindUnique.mockResolvedValueOnce({
      isActive: true,
      user: { id: userId, status: 'APPROVED' },
    });
    mockZikrTeraFindFirst.mockResolvedValueOnce({
      id: 'evt-webhook-1',
      ethiopianYear: 2019,
      ethiopianMonth: 4,
      scheduledEthiopianDay: 11,
      scheduledGregorianDate: new Date('2026-12-20T00:00:00.000Z'),
      status: 'CONFIRMED',
      notes: null,
      assignments: [
        {
          slotNumber: 1,
          deaconId: userId,
          deacon: {
            id: userId,
            fullName: 'Deacon Dawit',
            fullNameAm: 'ዲያቆን ዳዊት',
            title: null,
            titleAm: null,
            role: 'DEACON',
          },
        },
        {
          slotNumber: 2,
          deaconId: '22222222-2222-4222-8222-222222222222',
          deacon: {
            id: '22222222-2222-4222-8222-222222222222',
            fullName: 'Deacon Yohannes',
            fullNameAm: 'ዲያቆን ዮሐንስ',
            title: null,
            titleAm: null,
            role: 'DEACON',
          },
        },
        {
          slotNumber: 3,
          deaconId: '33333333-3333-4333-8333-333333333333',
          deacon: {
            id: '33333333-3333-4333-8333-333333333333',
            fullName: 'Deacon Samuel',
            fullNameAm: 'ዲያቆን ሳሙኤል',
            title: null,
            titleAm: null,
            role: 'DEACON',
          },
        },
      ],
    });
    const zikrRes = await postViaWorker(makeTelegramUpdate(1005, '/zikr'));
    expect(zikrRes.status).toBe(200);
    expect(sentReplies[4]?.text).toContain('ተረኛ ዲያቆናት (3)');
    expect(sentReplies[4]?.text).toContain('ዲ/ን ዮሐንስ');
  });
});

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const mockUserFindUnique = vi.fn();
const mockLinkCodeFindUnique = vi.fn();
const mockLinkCodeUpdateMany = vi.fn();
const mockLinkCodeCreate = vi.fn();
const mockLinkCodeUpdate = vi.fn();
const mockTelegramLinkFindUnique = vi.fn();
const mockTelegramLinkUpsert = vi.fn();
const mockAuditCreate = vi.fn();

const mockTx = {
  telegramLinkCode: {
    updateMany: mockLinkCodeUpdateMany,
    create: mockLinkCodeCreate,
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

beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL =
    'postgresql://test_user:test_pass@localhost:5432/test_db?schema=public';
  process.env.JWT_ACCESS_SECRET = 'test_access_secret_minimum_32_characters_long';
  process.env.JWT_REFRESH_SECRET =
    'test_refresh_secret_minimum_32_characters_long';
  process.env.BOT_INTERNAL_API_KEY =
    'test_bot_internal_api_key_min_32_characters';
  process.env.BOT_HMAC_SECRET = 'test_bot_hmac_secret_minimum_32_characters';
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Telegram Linking & Secured Internal Bot API', () => {
  it('rejects internal bot requests missing API key or valid HMAC signature with 401', async () => {
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const noHeadersRes = await request(app).get('/api/internal/telegram/dispatches');
    expect(noHeadersRes.status).toBe(401);

    const badSigRes = await request(app)
      .get('/api/internal/telegram/dispatches')
      .set('x-internal-api-key', 'test_bot_internal_api_key_min_32_characters')
      .set('x-timestamp', String(Date.now()))
      .set('x-signature', '0'.repeat(64));
    expect(badSigRes.status).toBe(401);
  });

  it('verifies a single-use link code over HMAC-signed internal API and invalidates it immediately', async () => {
    const { computeInternalBotSignature } = await import(
      '../src/middleware/internalBotAuth.js'
    );
    const { sha256Hex } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const userId = '11111111-1111-4111-8111-111111111111';
    const rawCode = 'ABCD-2345';
    const normalizedHash = sha256Hex('ABCD2345');

    mockLinkCodeFindUnique.mockResolvedValueOnce({
      id: 'code-1',
      userId,
      codeHash: normalizedHash,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
      user: {
        id: userId,
        fullName: 'Deacon Yohannes',
        fullNameAm: 'ዲያቆን ዮሐንስ',
        role: 'DEACON',
        status: 'APPROVED',
      },
    });
    mockTelegramLinkFindUnique.mockResolvedValueOnce(null);

    const body = JSON.stringify({
      code: rawCode,
      telegramUserId: '987654321',
      chatId: '987654321',
    });
    const timestamp = String(Date.now());
    const signature = computeInternalBotSignature({
      timestamp,
      method: 'POST',
      originalUrl: '/api/internal/telegram/link',
      rawBody: body,
      secret: 'test_bot_hmac_secret_minimum_32_characters',
    });

    const res = await request(app)
      .post('/api/internal/telegram/link')
      .set('Content-Type', 'application/json')
      .set('x-internal-api-key', 'test_bot_internal_api_key_min_32_characters')
      .set('x-timestamp', timestamp)
      .set('x-signature', signature)
      .send(body);

    expect(res.status).toBe(200);
    expect(res.body.linked).toBe(true);
    expect(res.body.user.id).toBe(userId);
    expect(mockLinkCodeUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'code-1' },
        data: { usedAt: expect.any(Date) },
      }),
    );
    expect(mockTelegramLinkUpsert).toHaveBeenCalled();
    expect(mockAuditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'TELEGRAM_ACCOUNT_LINKED' }),
      }),
    );
  });
});

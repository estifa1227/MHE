import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const mockUserFindUnique = vi.fn();
const mockDailyFindMany = vi.fn();
const mockDailyFindFirst = vi.fn();
const mockDailyCreate = vi.fn();
const mockDailyUpdate = vi.fn();
const mockAuditCreate = vi.fn();
const mockZikrFindMany = vi.fn();

const mockTx = {
  dailyLiturgicalReading: {
    findFirst: mockDailyFindFirst,
    create: mockDailyCreate,
    update: mockDailyUpdate,
  },
  auditLog: {
    create: mockAuditCreate,
  },
};

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: mockUserFindUnique,
    },
    dailyLiturgicalReading: {
      findMany: mockDailyFindMany,
      findFirst: mockDailyFindFirst,
      findUnique: vi.fn(),
    },
    zikrTeraEvent: {
      findMany: mockZikrFindMany,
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

describe('Public & Admin Daily Ethiopian Orthodox Liturgical Calendar', () => {
  const adminId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const deaconId = '11111111-1111-4111-8111-111111111111';

  it('prefers year-specific override over recurring reading, falls back to built-in commemoration, and never queries ZikrTeraEvent', async () => {
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    // 1. Both year-specific (2019) and recurring (null) exist -> picks 2019 override
    mockDailyFindMany.mockResolvedValueOnce([
      {
        id: 'rec-null',
        ethiopianMonth: 3,
        ethiopianDay: 17,
        ethiopianYear: null,
        metasebiyaAmharic: 'Recurring Saint Stephen',
        misbakGeEz: 'Recurring GeEz',
        misbakAmharic: 'Recurring Amharic',
        synaxariumTitle: 'Recurring Title',
        synaxariumSummary: 'Recurring Summary',
        updatedAt: new Date(),
      },
      {
        id: 'rec-2019',
        ethiopianMonth: 3,
        ethiopianDay: 17,
        ethiopianYear: 2019,
        metasebiyaAmharic: '2019 Special Commemoration',
        misbakGeEz: 'Special GeEz',
        misbakAmharic: 'Special Amharic',
        synaxariumTitle: 'Special Title',
        synaxariumSummary: 'Special Summary',
        updatedAt: new Date(),
      },
    ]);

    const overrideRes = await request(app).get(
      '/api/public/daily-liturgical?month=3&day=17&year=2019',
    );
    expect(overrideRes.status).toBe(200);
    expect(overrideRes.body.source).toBe('YEAR_OVERRIDE');
    expect(overrideRes.body.dateInfo.isPatronSaintDay).toBe(true);
    expect(overrideRes.body.reading.metasebiyaAmharic).toBe(
      '2019 Special Commemoration',
    );
    expect(overrideRes.body).not.toHaveProperty('zikrTera');
    expect(overrideRes.body).not.toHaveProperty('assignments');
    expect(mockZikrFindMany).not.toHaveBeenCalled();

    // 2. No DB record -> clean fallback to built-in 30-day Metasebiya
    mockDailyFindMany.mockResolvedValueOnce([]);
    const fallbackRes = await request(app).get(
      '/api/public/daily-liturgical?month=4&day=12&year=2019',
    );
    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.body.source).toBe('DEFAULT_MONTHLY');
    expect(fallbackRes.body.reading.metasebiyaAmharic).toContain('ቅዱስ ሚካኤል');
    expect(mockZikrFindMany).not.toHaveBeenCalled();
  });

  it('restricts PUT /api/admin/daily-liturgical to ADMIN and writes AuditLog', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const deaconToken = signAccessToken({
      sub: deaconId,
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconId,
      email: 'deacon@mahbere.org',
      fullName: 'Deacon',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });

    const forbiddenRes = await request(app)
      .put('/api/admin/daily-liturgical')
      .set('Authorization', `Bearer ${deaconToken}`)
      .send({
        ethiopianMonth: 3,
        ethiopianDay: 18,
        metasebiyaAmharic: 'Test',
      });
    expect(forbiddenRes.status).toBe(403);

    const adminToken = signAccessToken({
      sub: adminId,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    mockUserFindUnique.mockResolvedValueOnce({
      id: adminId,
      email: 'admin@mahbere.org',
      fullName: 'Admin',
      fullNameAm: null,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    mockDailyFindFirst.mockResolvedValueOnce(null);
    mockDailyCreate.mockResolvedValueOnce({
      id: 'reading-1',
      ethiopianMonth: 3,
      ethiopianDay: 18,
      ethiopianYear: null,
      metasebiyaAmharic: 'ቅዱስ ፊልጶስ',
      misbakGeEz: 'ክቡር ሞቱ',
      misbakAmharic: 'የቅዱሳኑ ሞት',
      synaxariumTitle: 'ስንክሳር',
      synaxariumSummary: 'ታሪክ',
    });

    const okRes = await request(app)
      .put('/api/admin/daily-liturgical')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ethiopianMonth: 3,
        ethiopianDay: 18,
        ethiopianYear: null,
        metasebiyaAmharic: 'ቅዱስ ፊልጶስ',
        misbakGeEz: 'ክቡር ሞቱ',
        misbakAmharic: 'የቅዱሳኑ ሞት',
        synaxariumTitle: 'ስንክሳር',
        synaxariumSummary: 'ታሪክ',
      });

    expect(okRes.status).toBe(200);
    expect(okRes.body.reading.id).toBe('reading-1');
    expect(mockAuditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'DAILY_LITURGICAL_SAVED' }),
      }),
    );
  });
});

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const mockUserFindUnique = vi.fn();
const mockDailyFindMany = vi.fn();
const mockDailyFindFirst = vi.fn();
const mockDailyCreate = vi.fn();
const mockDailyUpdate = vi.fn();
const mockDailyUpsert = vi.fn();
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
      upsert: mockDailyUpsert,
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

  it('fetches external Misbak, Synaxarium, Commemoration, and Fasting when missing in DB, caches by Ethiopian date, and recovers gracefully when offline', async () => {
    const { clearExternalLiturgicalCache } = await import(
      '../src/services/externalLiturgical.service.js'
    );
    const { getPublicDailyLiturgicalReading } = await import(
      '../src/services/dailyLiturgical.service.js'
    );
    clearExternalLiturgicalCache();

    // Return empty DB records for Tahsas 1, 2019
    mockDailyFindMany.mockResolvedValue([]);
    mockDailyUpsert.mockResolvedValue({});

    const mockFetch = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.includes('/v1/date/2019-04-01')) {
        return new Response(
          JSON.stringify({
            fasting: {
              isFasting: true,
              periods: [{ amharic: 'ጾመ ነቢያት', english: 'Fast of the Prophets' }],
            },
            feasts: [{ amharic: 'ልደተ ነቢይ ኤልያስ' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/v1/gitsawe/') || url.includes('/v1/sinksar/')) {
        return new Response('', { status: 404 });
      }
      if (url.includes('gitsawe/04-tahsas.json')) {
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
      if (url.includes('sinksar/4.json')) {
        return new Response(
          JSON.stringify({
            days: [
              {
                day: 1,
                entries: [
                  {
                    title: 'ስንክሳር ዘወርኀ ታኅሣሥ — ነቢይ ኤልያስ',
                    text: 'በዚችም በታኅሣሥ አንድ ቀን በእስራኤል ፊት ነቢይ ኤልያስ የተገለጠበት ነው ።',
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

    const first = await getPublicDailyLiturgicalReading({
      year: 2019,
      month: 4,
      day: 1,
      allowExternalInTest: true,
      fetchFn: mockFetch,
    });

    expect(first.source).toBe('EXTERNAL_API');
    expect(first.reading.metasebiyaAmharic).toContain('ልደታ ለማርያም');
    expect(first.reading.metasebiyaAmharic).toContain('ኤልያስ');
    expect(first.reading.fastingLabelAm).toContain('ጾመ ነቢያት');
    expect(first.reading.fastingLabelEn.length).toBeGreaterThan(0);
    expect(first.reading.misbakGeEz).toContain('መዝ· ፻፬ ቍ· ፲፬ – ፲፭');
    expect(first.reading.misbakGeEz).toContain('ወገሠጸ ነገሥተ በእንቲአሆሙ ።');
    expect(first.reading.misbakAmharic).toContain('ሉቃስ ም· ፬ ቍ· ፳፭ – ፵፫');
    expect(first.reading.synaxariumTitle).toContain('ነቢይ ኤልያስ');
    expect(first.reading.synaxariumSummary).toContain('ነቢይ ኤልያስ የተገለጠበት ነው');
    expect(mockDailyUpsert).toHaveBeenCalledTimes(1);

    const callsAfterFirst = mockFetch.mock.calls.length;
    expect(callsAfterFirst).toBeGreaterThan(0);

    // Second request for the same Ethiopian date hits in-memory cache with 0 extra fetch calls
    const second = await getPublicDailyLiturgicalReading({
      year: 2019,
      month: 4,
      day: 1,
      allowExternalInTest: true,
      fetchFn: mockFetch,
    });
    expect(mockFetch.mock.calls.length).toBe(callsAfterFirst);
    expect(second.reading.misbakGeEz).toBe(first.reading.misbakGeEz);

    // Partial admin override preserves manual misbak while filling missing synaxarium from external source
    mockDailyFindMany.mockResolvedValueOnce([
      {
        id: 'manual-partial',
        ethiopianMonth: 4,
        ethiopianDay: 1,
        ethiopianYear: 2019,
        metasebiyaAmharic: 'የአስተዳዳሪ መታሰቢያ',
        misbakGeEz: 'Custom Admin Misbak',
        misbakAmharic: '',
        synaxariumTitle: '',
        synaxariumSummary: '',
        updatedById: adminId,
        updatedAt: new Date(),
      },
    ]);
    const partialOverride = await getPublicDailyLiturgicalReading({
      year: 2019,
      month: 4,
      day: 1,
      allowExternalInTest: true,
      fetchFn: mockFetch,
    });
    expect(partialOverride.source).toBe('YEAR_OVERRIDE');
    expect(partialOverride.reading.metasebiyaAmharic).toBe('የአስተዳዳሪ መታሰቢያ');
    expect(partialOverride.reading.misbakGeEz).toBe('Custom Admin Misbak');
    expect(partialOverride.reading.synaxariumSummary).toContain('ነቢይ ኤልያስ');

    // Offline / external failure degrades gracefully to kenat monthly fallback without throwing
    clearExternalLiturgicalCache();
    mockDailyFindMany.mockResolvedValueOnce([]);
    const failingFetch = vi.fn<typeof fetch>(async () => {
      throw new Error('Network unreachable');
    });
    const offline = await getPublicDailyLiturgicalReading({
      year: 2019,
      month: 4,
      day: 2,
      allowExternalInTest: true,
      fetchFn: failingFetch,
    });
    expect(offline.source).toBe('DEFAULT_MONTHLY');
    expect(offline.reading.metasebiyaAmharic.length).toBeGreaterThan(0);
    expect(offline.reading.misbakGeEz).toBe('');
  });
});

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const mockUserFindUnique = vi.fn();
const mockUserDelete = vi.fn();
const mockZikrFindUnique = vi.fn();
const mockZikrDelete = vi.fn();
const mockMewachoFindMany = vi.fn();
const mockMewachoFindUnique = vi.fn();
const mockMewachoUpsert = vi.fn();
const mockMewachoDelete = vi.fn();
const mockSettingUpsert = vi.fn();
const mockAuditCreate = vi.fn();

const mockTx = {
  user: { delete: mockUserDelete },
  zikrTeraEvent: { delete: mockZikrDelete },
  mewachoContribution: {
    upsert: mockMewachoUpsert,
    delete: mockMewachoDelete,
  },
  systemSetting: { upsert: mockSettingUpsert },
  auditLog: { create: mockAuditCreate },
};

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: mockUserFindUnique,
    },
    zikrTeraEvent: {
      findUnique: mockZikrFindUnique,
    },
    mewachoContribution: {
      findMany: mockMewachoFindMany,
      findUnique: mockMewachoFindUnique,
    },
    systemSetting: {
      findUnique: vi.fn(),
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

describe('Mewacho & Admin Delete / Site Identity Management', () => {
  const adminId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const deaconId = '11111111-1111-4111-8111-111111111111';
  const zikrId = '99999999-9999-4999-8999-999999999999';
  const mewachoId = '77777777-7777-4777-8777-777777777777';

  it('lets an approved deacon view their own Mewacho contributions and totals', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconId,
      email: 'deacon@mahbere.org',
      fullName: 'Deacon Dawit',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockMewachoFindMany.mockResolvedValueOnce([
      {
        id: mewachoId,
        deaconId,
        ethiopianYear: 2019,
        ethiopianMonth: 3,
        amount: '250.00',
        currency: 'ETB',
        status: 'PAID',
        paidAt: new Date('2026-11-20T00:00:00.000Z'),
        receiptNumber: 'REC-001',
        notes: null,
      },
    ]);

    const token = signAccessToken({
      sub: deaconId,
      role: 'DEACON',
      status: 'APPROVED',
    });

    const res = await request(app)
      .get('/api/mewacho/my')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.contributions).toHaveLength(1);
    expect(res.body.summary.totalPaidAmount).toBe(250);
    expect(res.body.summary.paidCount).toBe(1);
  });

  it('blocks non-admin from recording/deleting Mewacho and allows ADMIN to delete deacon, Zikr Tera, and clear site identity', async () => {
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
      .delete(`/api/mewacho/${mewachoId}`)
      .set('Authorization', `Bearer ${deaconToken}`);
    expect(forbiddenRes.status).toBe(403);

    const adminToken = signAccessToken({
      sub: adminId,
      role: 'ADMIN',
      status: 'APPROVED',
    });

    // Self-delete blocked (400)
    mockUserFindUnique.mockResolvedValueOnce({
      id: adminId,
      email: 'admin@mahbere.org',
      fullName: 'Admin',
      fullNameAm: null,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    const selfDelRes = await request(app)
      .delete(`/api/admin/deacons/${adminId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(selfDelRes.status).toBe(400);

    // Delete another deacon -> 200
    mockUserFindUnique
      .mockResolvedValueOnce({
        id: adminId,
        email: 'admin@mahbere.org',
        fullName: 'Admin',
        fullNameAm: null,
        role: 'ADMIN',
        status: 'APPROVED',
      })
      .mockResolvedValueOnce({
        id: deaconId,
        email: 'deacon@mahbere.org',
        fullName: 'Deacon Dawit',
      });
    const delDeaconRes = await request(app)
      .delete(`/api/admin/deacons/${deaconId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delDeaconRes.status).toBe(200);
    expect(delDeaconRes.body.deleted).toBe(true);

    // Delete Zikr Tera -> 200
    mockUserFindUnique.mockResolvedValueOnce({
      id: adminId,
      email: 'admin@mahbere.org',
      fullName: 'Admin',
      fullNameAm: null,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    mockZikrFindUnique.mockResolvedValueOnce({
      id: zikrId,
      ethiopianYear: 2019,
      ethiopianMonth: 3,
    });
    const delZikrRes = await request(app)
      .delete(`/api/zikr-tera/${zikrId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delZikrRes.status).toBe(200);
    expect(delZikrRes.body.deleted).toBe(true);

    // Clear site identity (including home page website name) -> 200
    mockUserFindUnique.mockResolvedValueOnce({
      id: adminId,
      email: 'admin@mahbere.org',
      fullName: 'Admin',
      fullNameAm: null,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    const clearSiteRes = await request(app)
      .delete('/api/admin/site-identity')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(clearSiteRes.status).toBe(200);
    expect(clearSiteRes.body.cleared).toBe(true);
    expect(clearSiteRes.body.siteIdentity.siteNameEn).toBe('');
  });
});

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const mockUserFindUnique = vi.fn();
const mockUserCount = vi.fn();
const mockMewachoFindMany = vi.fn();
const mockMewachoFindUnique = vi.fn();
const mockMewachoFindFirst = vi.fn();
const mockMewachoCreate = vi.fn();
const mockMewachoUpdate = vi.fn();
const mockMewachoUpsert = vi.fn();
const mockMewachoDelete = vi.fn();
const mockAuditCreate = vi.fn();

const mockTx = {
  mewachoContribution: {
    findUnique: mockMewachoFindUnique,
    findFirst: mockMewachoFindFirst,
    create: mockMewachoCreate,
    update: mockMewachoUpdate,
    upsert: mockMewachoUpsert,
    delete: mockMewachoDelete,
  },
  auditLog: { create: mockAuditCreate },
};

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: mockUserFindUnique,
      count: mockUserCount,
    },
    mewachoContribution: {
      findMany: mockMewachoFindMany,
      findUnique: mockMewachoFindUnique,
      findFirst: mockMewachoFindFirst,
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

describe('Mewacho Ethiopian Payment Channels & Financial Reporting', () => {
  const adminId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const deaconOneId = '11111111-1111-4111-8111-111111111111';
  const deaconTwoId = '22222222-2222-4222-8222-222222222222';
  const contribId = '77777777-7777-4777-8777-777777777777';

  it('blocks deacons from accessing Admin financial reports, CSV export, and other members receipts (403)', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const deaconToken = signAccessToken({
      sub: deaconOneId,
      role: 'DEACON',
      status: 'APPROVED',
    });

    // 1. Blocked from Admin Financial Reports
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconOneId,
      email: 'deacon1@mahbere.org',
      fullName: 'Deacon One',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    const reportRes = await request(app)
      .get('/api/admin/finance/reports')
      .set('Authorization', `Bearer ${deaconToken}`);
    expect(reportRes.status).toBe(403);

    // 2. Blocked from CSV export
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconOneId,
      email: 'deacon1@mahbere.org',
      fullName: 'Deacon One',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    const exportRes = await request(app)
      .get('/api/admin/finance/reports/export')
      .set('Authorization', `Bearer ${deaconToken}`);
    expect(exportRes.status).toBe(403);

    // 3. Blocked from viewing another deacon's receipt
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconOneId,
      email: 'deacon1@mahbere.org',
      fullName: 'Deacon One',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockMewachoFindUnique.mockResolvedValueOnce({
      id: contribId,
      deaconId: deaconTwoId,
      receiptImageUrl: 'other-receipt.png',
    });
    const receiptRes = await request(app)
      .get(`/api/deacon/mewacho/${contribId}/receipt`)
      .set('Authorization', `Bearer ${deaconToken}`);
    expect(receiptRes.status).toBe(403);

    // 4. GET /api/deacon/mewacho strictly scopes query to req.authUser!.id
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconOneId,
      email: 'deacon1@mahbere.org',
      fullName: 'Deacon One',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockMewachoFindMany.mockResolvedValueOnce([]);
    const myRes = await request(app)
      .get('/api/deacon/mewacho?ethiopianYear=2019')
      .set('Authorization', `Bearer ${deaconToken}`);
    expect(myRes.status).toBe(200);
    expect(mockMewachoFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { deaconId: deaconOneId } }),
    );
  });

  it('rejects missing transactionRef on digital channels (400) and blocks duplicate Telebirr/CBE references (409)', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const deaconToken = signAccessToken({
      sub: deaconOneId,
      role: 'DEACON',
      status: 'APPROVED',
    });

    // Missing transactionRef for TELEBIRR -> 400
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconOneId,
      email: 'deacon1@mahbere.org',
      fullName: 'Deacon One',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    const missingRefRes = await request(app)
      .post('/api/deacon/mewacho')
      .set('Authorization', `Bearer ${deaconToken}`)
      .send({
        ethiopianYear: 2019,
        ethiopianMonth: 3,
        amountEtb: 250,
        paymentMethod: 'TELEBIRR',
      });
    expect(missingRefRes.status).toBe(400);

    // Duplicate transactionRef for CBE_BANK -> 409
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconOneId,
      email: 'deacon1@mahbere.org',
      fullName: 'Deacon One',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockMewachoFindUnique.mockResolvedValueOnce(null);
    mockMewachoFindFirst.mockResolvedValueOnce({ id: 'existing-row-id' });

    const duplicateRefRes = await request(app)
      .post('/api/deacon/mewacho')
      .set('Authorization', `Bearer ${deaconToken}`)
      .send({
        ethiopianYear: 2019,
        ethiopianMonth: 3,
        amountEtb: 300,
        paymentMethod: 'CBE_BANK',
        transactionRef: 'FT26330ABC12',
      });
    expect(duplicateRefRes.status).toBe(409);
    expect(duplicateRefRes.body.error.message).toMatch(/Duplicate transaction/i);

    // Valid Telebirr submission succeeds -> 201 with exact santim
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconOneId,
      email: 'deacon1@mahbere.org',
      fullName: 'Deacon One',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockMewachoFindUnique.mockResolvedValueOnce(null);
    mockMewachoFindFirst.mockResolvedValueOnce(null);
    mockMewachoCreate.mockResolvedValueOnce({
      id: contribId,
      deaconId: deaconOneId,
      ethiopianYear: 2019,
      ethiopianMonth: 3,
      amount: '250.50',
      amountInSantim: 25050,
      currency: 'ETB',
      paymentMethod: 'TELEBIRR',
      transactionRef: 'BL93X8K2M1',
      receiptImageUrl: null,
      status: 'PENDING_VERIFICATION',
      paidAt: null,
      verifiedAt: null,
      notes: null,
      createdAt: new Date('2026-11-27T12:00:00.000Z'),
    });

    const okRes = await request(app)
      .post('/api/deacon/mewacho')
      .set('Authorization', `Bearer ${deaconToken}`)
      .send({
        ethiopianYear: 2019,
        ethiopianMonth: 3,
        amountEtb: 250.5,
        paymentMethod: 'TELEBIRR',
        transactionRef: 'bl93x8k2m1',
      });
    expect(okRes.status).toBe(201);
    expect(okRes.body.contribution.amountInSantim).toBe(25050);
    expect(okRes.body.contribution.amountEtb).toBe(250.5);
    expect(okRes.body.contribution.transactionRef).toBe('BL93X8K2M1');
    expect(okRes.body.contribution.status).toBe('PENDING_VERIFICATION');
  });

  it('accurately aggregates santim across Telebirr, CBE, and Cash into ETB totals and exports UTF-8 BOM CSV', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const adminToken = signAccessToken({
      sub: adminId,
      role: 'ADMIN',
      status: 'APPROVED',
    });

    const sampleRows = [
      {
        id: 'c1',
        deaconId: deaconOneId,
        ethiopianYear: 2019,
        ethiopianMonth: 3,
        amount: '250.10',
        amountInSantim: 25010,
        currency: 'ETB',
        paymentMethod: 'TELEBIRR',
        transactionRef: 'TB-001',
        receiptImageUrl: null,
        status: 'VERIFIED',
        paidAt: new Date('2026-11-20T00:00:00.000Z'),
        verifiedAt: new Date('2026-11-21T00:00:00.000Z'),
        notes: null,
        createdAt: new Date('2026-11-20T00:00:00.000Z'),
        deacon: {
          id: deaconOneId,
          fullName: 'Deacon Dawit',
          fullNameAm: 'ዲያቆን ዳዊት',
          email: 'dawit@mahbere.org',
        },
        verifiedBy: { fullName: 'Mahbere Admin' },
      },
      {
        id: 'c2',
        deaconId: deaconTwoId,
        ethiopianYear: 2019,
        ethiopianMonth: 3,
        amount: '100.20',
        amountInSantim: 10020,
        currency: 'ETB',
        paymentMethod: 'CBE_BIRR',
        transactionRef: 'CBEB-002',
        receiptImageUrl: null,
        status: 'VERIFIED',
        paidAt: new Date('2026-11-20T00:00:00.000Z'),
        verifiedAt: new Date('2026-11-21T00:00:00.000Z'),
        notes: null,
        createdAt: new Date('2026-11-20T00:00:00.000Z'),
        deacon: {
          id: deaconTwoId,
          fullName: 'Deacon Yosef',
          fullNameAm: 'ዲያቆን ዮሴፍ',
          email: 'yosef@mahbere.org',
        },
        verifiedBy: { fullName: 'Mahbere Admin' },
      },
      {
        id: 'c3',
        deaconId: '33333333-3333-4333-8333-333333333333',
        ethiopianYear: 2019,
        ethiopianMonth: 4,
        amount: '50.05',
        amountInSantim: 5005,
        currency: 'ETB',
        paymentMethod: 'CASH',
        transactionRef: null,
        receiptImageUrl: null,
        status: 'VERIFIED',
        paidAt: new Date('2026-11-22T00:00:00.000Z'),
        verifiedAt: new Date('2026-11-22T00:00:00.000Z'),
        notes: 'Desk receipt',
        createdAt: new Date('2026-11-22T00:00:00.000Z'),
        deacon: {
          id: '33333333-3333-4333-8333-333333333333',
          fullName: 'Deacon Samuel',
          fullNameAm: 'ዲያቆን ሳሙኤል',
          email: 'samuel@mahbere.org',
        },
        verifiedBy: { fullName: 'Mahbere Admin' },
      },
      {
        id: 'c4',
        deaconId: '44444444-4444-4444-8444-444444444444',
        ethiopianYear: 2019,
        ethiopianMonth: 4,
        amount: '200.00',
        amountInSantim: 20000,
        currency: 'ETB',
        paymentMethod: 'MPESA',
        transactionRef: 'MP-004',
        receiptImageUrl: null,
        status: 'PENDING_VERIFICATION',
        paidAt: null,
        verifiedAt: null,
        notes: null,
        createdAt: new Date('2026-11-23T00:00:00.000Z'),
        deacon: {
          id: '44444444-4444-4444-8444-444444444444',
          fullName: 'Deacon Abel',
          fullNameAm: null,
          email: 'abel@mahbere.org',
        },
        verifiedBy: null,
      },
    ];

    // Report aggregation check (25010 + 10020 + 5005 = 40035 santim = 400.35 ETB)
    mockUserFindUnique.mockResolvedValueOnce({
      id: adminId,
      email: 'admin@mahbere.org',
      fullName: 'Mahbere Admin',
      fullNameAm: null,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    mockMewachoFindMany.mockResolvedValueOnce(sampleRows);
    mockUserCount.mockResolvedValueOnce(5);

    const reportRes = await request(app)
      .get('/api/admin/finance/reports?ethiopianYear=2019')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(reportRes.status).toBe(200);
    expect(reportRes.body.summary.totalVerifiedSantim).toBe(40035);
    expect(reportRes.body.summary.totalVerifiedEtb).toBe(400.35);
    expect(reportRes.body.summary.totalPendingSantim).toBe(20000);
    expect(reportRes.body.summary.totalPendingEtb).toBe(200);
    expect(reportRes.body.summary.telebirrTotalEtb).toBe(250.1);
    expect(reportRes.body.summary.cbeTotalEtb).toBe(100.2);
    expect(reportRes.body.summary.cashTotalEtb).toBe(50.05);
    expect(reportRes.body.memberCompliance.totalApprovedMembers).toBe(5);
    expect(reportRes.body.memberCompliance.paidMembersCount).toBe(3);
    expect(reportRes.body.memberCompliance.unpaidMembersCount).toBe(2);

    // UTF-8 BOM CSV Export check
    mockUserFindUnique.mockResolvedValueOnce({
      id: adminId,
      email: 'admin@mahbere.org',
      fullName: 'Mahbere Admin',
      fullNameAm: null,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    mockMewachoFindMany.mockResolvedValueOnce(sampleRows);

    const csvRes = await request(app)
      .get('/api/admin/finance/reports/export?ethiopianYear=2019')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toMatch(/text\/csv/);
    expect(csvRes.text.startsWith('\uFEFF')).toBe(true);
    expect(csvRes.text).toContain('Dn. Dawit,ዲ/ን ዳዊት');
    expect(csvRes.text).toContain('250.10');
    expect(csvRes.text).toContain('TB-001');
  });
});

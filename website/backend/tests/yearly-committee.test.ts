import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { getCurrentEthiopianDateInAddisAbaba } from '@mahbere/shared';

const mockUserFindUnique = vi.fn();
const mockUserFindMany = vi.fn();
const mockUserCount = vi.fn();
const mockCommitteeFindFirst = vi.fn();
const mockCommitteeFindMany = vi.fn();
const mockMewachoFindUnique = vi.fn();
const mockMewachoFindMany = vi.fn();
const mockMewachoUpdate = vi.fn();
const mockZikrFindUnique = vi.fn();
const mockAttendanceUpsert = vi.fn();
const mockAuditCreate = vi.fn();

const mockTx = {
  mewachoContribution: {
    update: mockMewachoUpdate,
  },
  attendanceRecord: {
    upsert: mockAttendanceUpsert,
  },
  auditLog: {
    create: mockAuditCreate,
  },
};

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: mockUserFindUnique,
      findMany: mockUserFindMany,
      count: mockUserCount,
    },
    yearlyCommitteeAssignment: {
      findFirst: mockCommitteeFindFirst,
      findMany: mockCommitteeFindMany,
    },
    mewachoContribution: {
      findUnique: mockMewachoFindUnique,
      findMany: mockMewachoFindMany,
    },
    zikrTeraEvent: {
      findUnique: mockZikrFindUnique,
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

describe('Yearly Committee Role Assignments RBAC & Isolation', () => {
  const currentEthYear = getCurrentEthiopianDateInAddisAbaba().year;
  const financeDeaconId = '11111111-1111-4111-8111-111111111111';
  const attendanceDeaconId = '22222222-2222-4222-8222-222222222222';
  const targetDeaconId = '33333333-3333-4333-8333-333333333333';
  const contribId = '77777777-7777-4777-8777-777777777777';
  const zikrTeraId = '99999999-9999-4999-8999-999999999999';

  it('allows active current-year FINANCE_CONTROLLER to verify payments & view reports (200) while blocking attendance & admin deacon endpoints (403)', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const financeToken = signAccessToken({
      sub: financeDeaconId,
      role: 'DEACON',
      status: 'APPROVED',
    });

    const financeUser = {
      id: financeDeaconId,
      email: 'finance-controller@mahbere.org',
      fullName: 'Deacon Finance',
      fullNameAm: 'ዲያቆን ፋይናንስ',
      role: 'DEACON',
      status: 'APPROVED',
    };

    // 1. Verify Telebirr payment -> 200 OK
    mockUserFindUnique.mockResolvedValueOnce(financeUser);
    mockCommitteeFindFirst.mockResolvedValueOnce({ id: 'term-fin-1' });
    mockMewachoFindUnique.mockResolvedValueOnce({
      id: contribId,
      deaconId: targetDeaconId,
      ethiopianYear: currentEthYear,
      ethiopianMonth: 3,
      amount: '250.00',
      amountInSantim: 25000,
      paymentMethod: 'TELEBIRR',
      transactionRef: 'TB-999',
      status: 'PENDING_VERIFICATION',
      paidAt: null,
    });
    mockMewachoUpdate.mockResolvedValueOnce({
      id: contribId,
      deaconId: targetDeaconId,
      ethiopianYear: currentEthYear,
      ethiopianMonth: 3,
      amount: '250.00',
      amountInSantim: 25000,
      currency: 'ETB',
      paymentMethod: 'TELEBIRR',
      transactionRef: 'TB-999',
      receiptImageUrl: null,
      status: 'VERIFIED',
      paidAt: new Date('2026-11-28T00:00:00.000Z'),
      verifiedAt: new Date('2026-11-28T00:00:00.000Z'),
      notes: null,
      createdAt: new Date('2026-11-27T00:00:00.000Z'),
      deacon: {
        id: targetDeaconId,
        fullName: 'Target Deacon',
        fullNameAm: null,
        email: 'target@mahbere.org',
      },
      verifiedBy: { id: financeDeaconId, fullName: 'Deacon Finance' },
    });

    const verifyRes = await request(app)
      .patch(`/api/admin/finance/contributions/${contribId}/verify`)
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ action: 'VERIFY' });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.contribution.status).toBe('VERIFIED');
    expect(mockCommitteeFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: financeDeaconId,
          ethiopianYear: currentEthYear,
          committeeRole: 'FINANCE_CONTROLLER',
          status: 'ACTIVE',
        }),
      }),
    );

    // 2. View financial reports -> 200 OK
    mockUserFindUnique.mockResolvedValueOnce(financeUser);
    mockCommitteeFindFirst.mockResolvedValueOnce({ id: 'term-fin-1' });
    mockMewachoFindMany.mockResolvedValueOnce([]);
    mockUserCount.mockResolvedValueOnce(10);

    const reportRes = await request(app)
      .get(`/api/admin/finance/reports?ethiopianYear=${currentEthYear}`)
      .set('Authorization', `Bearer ${financeToken}`);
    expect(reportRes.status).toBe(200);

    // 3. Blocked from Attendance Management -> 403 Forbidden
    mockUserFindUnique.mockResolvedValueOnce(financeUser);
    mockCommitteeFindFirst.mockResolvedValueOnce(null);

    const attRes = await request(app)
      .get('/api/attendance/reports/monthly')
      .set('Authorization', `Bearer ${financeToken}`);
    expect(attRes.status).toBe(403);

    // 4. Blocked from Admin Deacon Approval -> 403 Forbidden
    mockUserFindUnique.mockResolvedValueOnce(financeUser);
    const adminDeaconRes = await request(app)
      .patch(`/api/admin/deacons/${targetDeaconId}/review`)
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ action: 'APPROVE', role: 'DEACON' });
    expect(adminDeaconRes.status).toBe(403);
  });

  it('allows active current-year ATTENDANCE_CONTROLLER to record attendance (200) while blocking financial endpoints (403)', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const attendanceToken = signAccessToken({
      sub: attendanceDeaconId,
      role: 'DEACON',
      status: 'APPROVED',
    });

    const attendanceUser = {
      id: attendanceDeaconId,
      email: 'attendance-controller@mahbere.org',
      fullName: 'Deacon Attendance',
      fullNameAm: 'ዲያቆን ክትትል',
      role: 'DEACON',
      status: 'APPROVED',
    };

    // 1. Record Zikr Tera attendance -> 200 OK
    mockUserFindUnique.mockResolvedValueOnce(attendanceUser);
    mockCommitteeFindFirst.mockResolvedValueOnce({ id: 'term-att-1' });
    mockZikrFindUnique.mockResolvedValueOnce({ id: zikrTeraId });
    mockUserFindMany.mockResolvedValueOnce([{ id: targetDeaconId }]);
    mockAttendanceUpsert.mockResolvedValueOnce({
      id: 'att-rec-1',
      zikrTeraId,
      deaconId: targetDeaconId,
      status: 'PRESENT',
    });

    const putAttRes = await request(app)
      .put(`/api/attendance/zikr-tera/${zikrTeraId}`)
      .set('Authorization', `Bearer ${attendanceToken}`)
      .send({
        records: [{ deaconId: targetDeaconId, status: 'PRESENT' }],
      });

    expect(putAttRes.status).toBe(200);
    expect(putAttRes.body.count).toBe(1);

    // 2. Blocked from Financial Reports -> 403 Forbidden
    mockUserFindUnique.mockResolvedValueOnce(attendanceUser);
    mockCommitteeFindFirst.mockResolvedValueOnce(null);

    const financeRes = await request(app)
      .get('/api/admin/finance/reports')
      .set('Authorization', `Bearer ${attendanceToken}`);
    expect(financeRes.status).toBe(403);
  });

  it('immediately returns 403 Forbidden once a term is COMPLETED or when accessing a past Ethiopian year (2018 E.C.)', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const formerControllerToken = signAccessToken({
      sub: financeDeaconId,
      role: 'DEACON',
      status: 'APPROVED',
    });

    const formerUser = {
      id: financeDeaconId,
      email: 'former-controller@mahbere.org',
      fullName: 'Former Controller',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    };

    // 1. Term marked COMPLETED -> findFirst(ACTIVE) returns null -> 403 Forbidden
    mockUserFindUnique.mockResolvedValueOnce(formerUser);
    mockCommitteeFindFirst.mockResolvedValueOnce(null);

    const completedTermRes = await request(app)
      .get('/api/admin/finance/reports')
      .set('Authorization', `Bearer ${formerControllerToken}`);
    expect(completedTermRes.status).toBe(403);

    // 2. Past Ethiopian year (2018 E.C.) request -> 403 Forbidden
    mockUserFindUnique.mockResolvedValueOnce(formerUser);

    const pastYearRes = await request(app)
      .get('/api/admin/finance/reports?ethiopianYear=2018')
      .set('Authorization', `Bearer ${formerControllerToken}`);
    expect(pastYearRes.status).toBe(403);
  });
});

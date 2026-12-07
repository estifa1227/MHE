import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const mockUserFindUnique = vi.fn();
const mockUserFindMany = vi.fn().mockResolvedValue([]);
const mockZikrFindUnique = vi.fn();
const mockZikrFindFirst = vi.fn();
const mockZikrCreate = vi.fn();
const mockZikrUpdate = vi.fn();
const mockAssignmentDeleteMany = vi.fn();
const mockAssignmentCreateMany = vi.fn();
const mockAttendanceUpsert = vi.fn();
const mockAuditCreate = vi.fn();

const mockTx = {
  zikrTeraEvent: {
    create: mockZikrCreate,
    update: mockZikrUpdate,
  },
  zikrTeraAssignment: {
    deleteMany: mockAssignmentDeleteMany,
    createMany: mockAssignmentCreateMany,
  },
  attendanceRecord: {
    upsert: mockAttendanceUpsert,
  },
  notification: {
    deleteMany: vi.fn(),
    createMany: vi.fn().mockResolvedValue({ count: 0 }),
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
    },
    zikrTeraEvent: {
      findUnique: mockZikrFindUnique,
      findFirst: mockZikrFindFirst,
      findMany: vi.fn(),
    },
    attendanceRecord: {
      findMany: vi.fn(),
    },
    notificationLog: {
      findMany: vi.fn().mockResolvedValue([]),
      createMany: vi.fn(),
    },
    auditLog: {
      create: mockAuditCreate,
      findMany: vi.fn(),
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

describe('Zikr Tera 3-Deacon Assignment & Attendance RBAC', () => {
  const adminId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const zikrId = '99999999-9999-4999-8999-999999999999';
  const d1 = '11111111-1111-4111-8111-111111111111';
  const d2 = '22222222-2222-4222-8222-222222222222';
  const d3 = '33333333-3333-4333-8333-333333333333';

  it('blocks non-3 deacon assignments at Zod validation and verifies APPROVED status in service', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const adminToken = signAccessToken({
      sub: adminId,
      role: 'ADMIN',
      status: 'APPROVED',
    });

    // Only 2 deacons -> 400 VALIDATION_ERROR
    mockUserFindUnique.mockResolvedValueOnce({
      id: adminId,
      email: 'admin@mahbere.org',
      fullName: 'Admin',
      fullNameAm: null,
      role: 'ADMIN',
      status: 'APPROVED',
    });

    const twoRes = await request(app)
      .put(`/api/zikr-tera/${zikrId}/assignments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ deaconIds: [d1, d2], confirm: true });

    expect(twoRes.status).toBe(400);
    expect(twoRes.body.error.code).toBe('VALIDATION_ERROR');

    // 3 valid UUIDs, but one is not APPROVED -> 400 BAD_REQUEST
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
      status: 'DRAFT',
      confirmedAt: null,
      assignments: [],
    });
    mockUserFindMany.mockResolvedValueOnce([
      { id: d1, fullName: 'D1', fullNameAm: null },
      { id: d2, fullName: 'D2', fullNameAm: null },
    ]);

    const unapprovedRes = await request(app)
      .put(`/api/zikr-tera/${zikrId}/assignments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ deaconIds: [d1, d2, d3], confirm: true });

    expect(unapprovedRes.status).toBe(400);
    expect(unapprovedRes.body.error.code).toBe('BAD_REQUEST');

    // 3 APPROVED deacons -> 200 OK & confirmed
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
      scheduledEthiopianDay: 20,
      scheduledGregorianDate: new Date('2026-11-29T00:00:00.000Z'),
      status: 'DRAFT',
      confirmedAt: null,
      assignments: [],
    });
    mockUserFindMany.mockResolvedValueOnce([
      { id: d1, fullName: 'D1', fullNameAm: null },
      { id: d2, fullName: 'D2', fullNameAm: null },
      { id: d3, fullName: 'D3', fullNameAm: null },
    ]);
    mockZikrUpdate.mockResolvedValueOnce({
      id: zikrId,
      ethiopianYear: 2019,
      ethiopianMonth: 3,
      scheduledEthiopianDay: 20,
      scheduledGregorianDate: new Date('2026-11-29T00:00:00.000Z'),
      status: 'CONFIRMED',
      confirmedAt: new Date(),
      assignments: [
        { slotNumber: 1, deaconId: d1, deacon: { id: d1, fullName: 'D1', fullNameAm: null } },
        { slotNumber: 2, deaconId: d2, deacon: { id: d2, fullName: 'D2', fullNameAm: null } },
        { slotNumber: 3, deaconId: d3, deacon: { id: d3, fullName: 'D3', fullNameAm: null } },
      ],
    });

    const okRes = await request(app)
      .put(`/api/zikr-tera/${zikrId}/assignments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ deaconIds: [d1, d2, d3], confirm: true });

    expect(okRes.status).toBe(200);
    expect(okRes.body.event.status).toBe('CONFIRMED');
    expect(okRes.body.event.assignments).toHaveLength(3);
    expect(mockAuditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'ZIKR_TERA_ASSIGNED',
          targetId: zikrId,
        }),
      }),
    );
  });

  it('restricts attendance recording to ADMIN and ATTENDANCE_OFFICER (blocks regular DEACON)', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    mockUserFindUnique.mockResolvedValueOnce({
      id: d1,
      email: 'deacon@mahbere.org',
      fullName: 'Deacon',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });

    const deaconToken = signAccessToken({
      sub: d1,
      role: 'DEACON',
      status: 'APPROVED',
    });

    const res = await request(app)
      .put(`/api/attendance/zikr-tera/${zikrId}`)
      .set('Authorization', `Bearer ${deaconToken}`)
      .send({
        records: [{ deaconId: d1, status: 'PRESENT' }],
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const mockUserFindMany = vi.fn();
const mockUserFindUnique = vi.fn();
const mockUserUpdate = vi.fn();
const mockAuditCreate = vi.fn();
const mockPublicContentFindMany = vi.fn();

const mockTx = {
  user: { update: mockUserUpdate },
  auditLog: { create: mockAuditCreate },
};

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: {
      findMany: mockUserFindMany,
      findUnique: mockUserFindUnique,
      update: mockUserUpdate,
      groupBy: vi.fn(),
      count: vi.fn(),
    },
    publicContent: {
      findMany: mockPublicContentFindMany,
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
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

describe('Public Privacy Exclusion & Admin Review/Curation Routes', () => {
  it('queries only APPROVED & publicly visible deacons with strict field projection on GET /api/public/deacons', async () => {
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    mockUserFindMany.mockResolvedValueOnce([
      {
        id: '11111111-1111-4111-8111-111111111111',
        fullName: 'Deacon Dawit Tesfaye',
        fullNameAm: 'ዲያቆን ዳዊት ተስፋዬ',
        publicTitle: 'Liturgical Choir Coordinator',
        publicTitleAm: 'የመዝሙር አስተባባሪ',
        publicBio: 'Serving rural churches',
        publicBioAm: 'የገጠር አብያተ ክርስቲያናት አገልጋይ',
        publicAchievements: 'Organized youth training',
        publicAchievementsAm: 'የወጣቶች ሥልጠና አስተባባሪ',
        avatarUrl: null,
        serviceStartYear: 2014,
      },
    ]);

    const res = await request(app).get('/api/public/deacons');

    expect(res.status).toBe(200);
    expect(res.body.deacons).toHaveLength(1);
    expect(mockUserFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'APPROVED',
          isPublicProfileVisible: true,
        },
        select: expect.objectContaining({
          id: true,
          fullName: true,
          publicBio: true,
        }),
      }),
    );

    const selectArg = mockUserFindMany.mock.calls[0]![0].select;
    expect(selectArg).not.toHaveProperty('email');
    expect(selectArg).not.toHaveProperty('phone');
    expect(selectArg).not.toHaveProperty('passwordHash');
    expect(selectArg).not.toHaveProperty('attendanceRecords');
    expect(selectArg).not.toHaveProperty('zikrTeraAssignments');
  });

  it('approves a PENDING deacon as ADMIN and writes an immutable AuditLog', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const adminId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const targetId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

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
        id: targetId,
        email: 'pending@mahbere.org',
        role: 'PENDING_DEACON',
        status: 'PENDING',
      });

    mockUserUpdate.mockResolvedValueOnce({
      id: targetId,
      email: 'pending@mahbere.org',
      fullName: 'Pending Deacon',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
      isPublicProfileVisible: false,
      approvedAt: new Date(),
    });

    const token = signAccessToken({
      sub: adminId,
      role: 'ADMIN',
      status: 'APPROVED',
    });

    const res = await request(app)
      .patch(`/api/admin/deacons/${targetId}/review`)
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'APPROVE' });

    expect(res.status).toBe(200);
    expect(res.body.user.status).toBe('APPROVED');
    expect(res.body.user.role).toBe('DEACON');
    expect(mockAuditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorId: adminId,
          action: 'DEACON_APPROVE',
          targetEntity: 'User',
          targetId,
        }),
      }),
    );
  });

  it('blocks non-APPROVED deacon from public profile visibility curation', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const adminId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const targetId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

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
        id: targetId,
        status: 'PENDING',
      });

    const token = signAccessToken({
      sub: adminId,
      role: 'ADMIN',
      status: 'APPROVED',
    });

    const res = await request(app)
      .patch(`/api/admin/deacons/${targetId}/curation`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isPublicProfileVisible: true });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });
});

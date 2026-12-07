import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';

const mockUserFindUnique = vi.fn();
const mockTransaction = vi.fn();

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: mockUserFindUnique,
    },
    refreshToken: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    $transaction: mockTransaction,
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

describe('Auth, Password Hashing & RBAC Middleware', () => {
  it('hashes passwords with bcrypt cost >= 12', async () => {
    const { hashPassword, verifyPassword, BCRYPT_COST } = await import(
      '../src/lib/crypto.js'
    );
    expect(BCRYPT_COST).toBeGreaterThanOrEqual(12);

    const hash = await hashPassword('StrongPass!234');
    expect(bcrypt.getRounds(hash)).toBeGreaterThanOrEqual(12);
    expect(await verifyPassword('StrongPass!234', hash)).toBe(true);
    expect(await verifyPassword('WrongPass', hash)).toBe(false);
  });

  it('rejects unauthenticated requests to GET /api/auth/me with 401', async () => {
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('blocks PENDING, REJECTED, and SUSPENDED users in requireApproved and requireRole', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { authenticate, requireApproved, requireRole } = await import(
      '../src/middleware/auth.js'
    );
    const express = (await import('express')).default;
    const { errorHandler } = await import('../src/middleware/errorHandler.js');

    const testApp = express();
    testApp.get('/private', authenticate, requireApproved, (_req, res) => {
      res.status(200).json({ ok: true });
    });
    testApp.get(
      '/admin-only',
      authenticate,
      requireRole('ADMIN'),
      (_req, res) => {
        res.status(200).json({ ok: true });
      },
    );
    testApp.use(errorHandler);

    for (const status of ['PENDING', 'REJECTED', 'SUSPENDED'] as const) {
      mockUserFindUnique.mockResolvedValueOnce({
        id: '11111111-1111-4111-8111-111111111111',
        email: 'deacon@example.com',
        fullName: 'Test Deacon',
        fullNameAm: null,
        role: 'DEACON',
        status,
      });

      const token = signAccessToken({
        sub: '11111111-1111-4111-8111-111111111111',
        role: 'DEACON',
        status,
      });

      const res = await request(testApp)
        .get('/private')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }

    // Approved DEACON blocked from ADMIN route
    mockUserFindUnique.mockResolvedValueOnce({
      id: '11111111-1111-4111-8111-111111111111',
      email: 'deacon@example.com',
      fullName: 'Test Deacon',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    const deaconToken = signAccessToken({
      sub: '11111111-1111-4111-8111-111111111111',
      role: 'DEACON',
      status: 'APPROVED',
    });
    const adminBlockedRes = await request(testApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${deaconToken}`);
    expect(adminBlockedRes.status).toBe(403);

    // Approved ADMIN allowed on ADMIN route
    mockUserFindUnique.mockResolvedValueOnce({
      id: '22222222-2222-4222-8222-222222222222',
      email: 'admin@example.com',
      fullName: 'Admin User',
      fullNameAm: null,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    const adminToken = signAccessToken({
      sub: '22222222-2222-4222-8222-222222222222',
      role: 'ADMIN',
      status: 'APPROVED',
    });
    const adminAllowedRes = await request(testApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminAllowedRes.status).toBe(200);
    expect(adminAllowedRes.body.ok).toBe(true);
  });

  it('rejects invalid registration payload via Zod validation (400)', async () => {
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const res = await request(app).post('/api/auth/register').send({
      email: 'not-an-email',
      password: '123',
      fullName: 'A',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('keeps refresh and login rate limiters isolated and skips successful logins', async () => {
    const express = (await import('express')).default;
    const { createAuthRateLimiter, createRefreshRateLimiter } = await import(
      '../src/middleware/rateLimiters.js'
    );

    const testApp = express();
    const loginLimiter = createAuthRateLimiter({ max: 2, skip: () => false });
    const refreshLimiter = createRefreshRateLimiter({
      max: 2,
      skip: () => false,
    });

    testApp.post('/refresh', refreshLimiter, (_req, res) => {
      res.status(401).json({ error: { code: 'UNAUTHORIZED' } });
    });
    testApp.post('/login-ok', loginLimiter, (_req, res) => {
      res.status(200).json({ ok: true });
    });
    testApp.post('/login-fail', loginLimiter, (_req, res) => {
      res.status(401).json({ error: { code: 'UNAUTHORIZED' } });
    });

    // Exhaust refresh limiter completely
    await request(testApp).post('/refresh').expect(401);
    await request(testApp).post('/refresh').expect(401);
    await request(testApp).post('/refresh').expect(429);

    // Successful logins do not count toward loginLimiter (skipSuccessfulRequests: true)
    await request(testApp).post('/login-ok').expect(200);
    await request(testApp).post('/login-ok').expect(200);
    await request(testApp).post('/login-ok').expect(200);

    // Only failed logins count toward loginLimiter
    await request(testApp).post('/login-fail').expect(401);
    await request(testApp).post('/login-fail').expect(401);
    const blocked = await request(testApp).post('/login-fail').expect(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });

  it('normalizes deacon clerical titles on registration and profile updates without duplicating or altering non-deacon ADMIN', async () => {
    const { createApp } = await import('../src/app.js');
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const app = createApp();

    // 1. Register unprefixed name -> stores Dn. & ዲ/ን automatically
    mockUserFindUnique.mockResolvedValueOnce(null);
    let capturedCreateData: Record<string, unknown> | undefined;
    mockTransaction.mockImplementationOnce(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        user: {
          create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
            capturedCreateData = data;
            return {
              id: '33333333-3333-4333-8333-333333333333',
              email: data.email,
              fullName: data.fullName,
              fullNameAm: data.fullNameAm,
              title: data.title,
              titleAm: data.titleAm,
              role: data.role,
              status: data.status,
              createdAt: new Date(),
            };
          }),
        },
        auditLog: { create: vi.fn(async () => ({})) },
      };
      return cb(tx);
    });

    const regRes = await request(app).post('/api/auth/register').send({
      email: 'temesgen@example.com',
      password: 'StrongPassword123!',
      fullName: 'Dn. Temesgen Abebe',
      fullNameAm: 'ተመስገን አበበ',
    });

    expect(regRes.status).toBe(201);
    expect(capturedCreateData?.fullName).toBe('Dn. Temesgen Abebe');
    expect(capturedCreateData?.fullNameAm).toBe('ዲ/ን ተመስገን አበበ');
    expect(capturedCreateData?.title).toBe('Dn.');
    expect(capturedCreateData?.titleAm).toBe('ዲ/ን');

    // 2. Profile update with clerical title override swaps title cleanly
    mockUserFindUnique.mockResolvedValueOnce({
      id: '33333333-3333-4333-8333-333333333333',
      email: 'temesgen@example.com',
      fullName: 'Dn. Temesgen Abebe',
      fullNameAm: 'ዲ/ን ተመስገን አበበ',
      title: 'Dn.',
      titleAm: 'ዲ/ን',
      role: 'DEACON',
      status: 'APPROVED',
    });

    let capturedUpdateData: Record<string, unknown> | undefined;
    mockTransaction.mockImplementationOnce(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        user: {
          findUnique: vi.fn(async () => ({
            fullName: 'Dn. Temesgen Abebe',
            fullNameAm: 'ዲ/ን ተመስገን አበበ',
            title: 'Dn.',
            titleAm: 'ዲ/ን',
            role: 'DEACON',
          })),
          update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
            capturedUpdateData = data;
            return {
              id: '33333333-3333-4333-8333-333333333333',
              email: 'temesgen@example.com',
              fullName: data.fullName,
              fullNameAm: data.fullNameAm,
              title: data.title,
              titleAm: data.titleAm,
              phone: null,
              role: 'DEACON',
              status: 'APPROVED',
              telegramNotificationsEnabled: true,
              publicBio: null,
              publicBioAm: null,
            };
          }),
        },
        auditLog: { create: vi.fn(async () => ({})) },
      };
      return cb(tx);
    });

    const deaconToken = signAccessToken({
      sub: '33333333-3333-4333-8333-333333333333',
      role: 'DEACON',
      status: 'APPROVED',
    });

    const profRes = await request(app)
      .patch('/api/deacon/profile')
      .set('Authorization', `Bearer ${deaconToken}`)
      .send({ title: 'ሊቀ ዲያቆናት' });

    expect(profRes.status).toBe(200);
    expect(capturedUpdateData?.fullName).toBe('Liqe Diakonat Temesgen Abebe');
    expect(capturedUpdateData?.fullNameAm).toBe('ሊቀ ዲያቆናት ተመስገን አበበ');

    // 3. Seeded non-deacon ADMIN keeps Mahbere Administrator intact on profile save
    mockUserFindUnique.mockResolvedValueOnce({
      id: '22222222-2222-4222-8222-222222222222',
      email: 'admin@example.com',
      fullName: 'Mahbere Administrator',
      fullNameAm: 'የማኅበሩ አስተዳዳሪ',
      title: null,
      titleAm: null,
      role: 'ADMIN',
      status: 'APPROVED',
    });

    let capturedAdminUpdate: Record<string, unknown> | undefined;
    mockTransaction.mockImplementationOnce(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        user: {
          findUnique: vi.fn(async () => ({
            fullName: 'Mahbere Administrator',
            fullNameAm: 'የማኅበሩ አስተዳዳሪ',
            title: null,
            titleAm: null,
            role: 'ADMIN',
          })),
          update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
            capturedAdminUpdate = data;
            return {
              id: '22222222-2222-4222-8222-222222222222',
              email: 'admin@example.com',
              fullName: data.fullName,
              fullNameAm: data.fullNameAm,
              title: data.title,
              titleAm: data.titleAm,
              phone: null,
              role: 'ADMIN',
              status: 'APPROVED',
              telegramNotificationsEnabled: true,
              publicBio: null,
              publicBioAm: null,
            };
          }),
        },
        auditLog: { create: vi.fn(async () => ({})) },
      };
      return cb(tx);
    });

    const adminToken = signAccessToken({
      sub: '22222222-2222-4222-8222-222222222222',
      role: 'ADMIN',
      status: 'APPROVED',
    });

    const adminRes = await request(app)
      .patch('/api/deacon/profile')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ fullName: 'Mahbere Administrator' });

    expect(adminRes.status).toBe(200);
    expect(capturedAdminUpdate?.fullName).toBe('Mahbere Administrator');
    expect(capturedAdminUpdate?.title).toBeNull();
  });
});

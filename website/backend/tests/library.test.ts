import fs from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const mockUserFindUnique = vi.fn();
const mockLibraryFindMany = vi.fn();
const mockLibraryFindUnique = vi.fn();
const mockLibraryCreate = vi.fn();
const mockLibraryUpdate = vi.fn();
const mockLibraryDelete = vi.fn();
const mockAuditCreate = vi.fn();

const mockTx = {
  liturgicalResource: {
    create: mockLibraryCreate,
    update: mockLibraryUpdate,
    delete: mockLibraryDelete,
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
    liturgicalResource: {
      findMany: mockLibraryFindMany,
      findUnique: mockLibraryFindUnique,
    },
    auditLog: {
      create: mockAuditCreate,
    },
    $transaction: vi.fn((cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
    $disconnect: vi.fn(),
  },
}));

const createdTestFiles: string[] = [];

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

afterEach(async () => {
  const { removeLibraryFileSafe } = await import(
    '../src/middleware/libraryUpload.js'
  );
  while (createdTestFiles.length > 0) {
    const key = createdTestFiles.pop()!;
    await removeLibraryFileSafe(key);
  }
});

describe('Liturgical Library (Metsahft & Zema) Security, Upload & Streaming', () => {
  const adminId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const deaconId = '11111111-1111-4111-8111-111111111111';
  const resourceId = '88888888-8888-4888-8888-888888888888';

  it('blocks unauthenticated (401) and PENDING (403) users from library endpoints and files', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const unauthList = await request(app).get('/api/deacon/library');
    expect(unauthList.status).toBe(401);

    const unauthFile = await request(app).get(
      `/api/deacon/library/${resourceId}/file`,
    );
    expect(unauthFile.status).toBe(401);

    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconId,
      email: 'pending@mahbere.org',
      fullName: 'Pending User',
      fullNameAm: null,
      role: 'PENDING_DEACON',
      status: 'PENDING',
    });

    const pendingToken = signAccessToken({
      sub: deaconId,
      role: 'PENDING_DEACON',
      status: 'PENDING',
    });
    const pendingRes = await request(app)
      .get('/api/deacon/library')
      .set('Authorization', `Bearer ${pendingToken}`);
    expect(pendingRes.status).toBe(403);
  });

  it('blocks non-admin from uploading, allows ADMIN upload, and streams Range + download for approved deacons', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { resolveLibraryFilePath } = await import(
      '../src/middleware/libraryUpload.js'
    );
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const deaconToken = signAccessToken({
      sub: deaconId,
      role: 'DEACON',
      status: 'APPROVED',
    });
    const adminToken = signAccessToken({
      sub: adminId,
      role: 'ADMIN',
      status: 'APPROVED',
    });

    // Regular deacon blocked from admin upload (403)
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconId,
      email: 'deacon@mahbere.org',
      fullName: 'Deacon Dawit',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    const forbiddenUpload = await request(app)
      .post('/api/admin/library')
      .set('Authorization', `Bearer ${deaconToken}`)
      .send({});
    expect(forbiddenUpload.status).toBe(403);

    // Admin rejects invalid MIME type (400)
    mockUserFindUnique.mockResolvedValueOnce({
      id: adminId,
      email: 'admin@mahbere.org',
      fullName: 'Admin',
      fullNameAm: null,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    const invalidUpload = await request(app)
      .post('/api/admin/library')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('titleAmharic', 'መጽሐፍ')
      .field('titleEnglish', 'Invalid File')
      .field('category', 'METSAHFT')
      .attach('file', Buffer.from('not-allowed'), {
        filename: 'bad.txt',
        contentType: 'text/plain',
      });
    expect(invalidUpload.status).toBe(400);

    // Admin uploads valid MP3 audio file (201)
    mockUserFindUnique.mockResolvedValueOnce({
      id: adminId,
      email: 'admin@mahbere.org',
      fullName: 'Admin',
      fullNameAm: null,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    const audioBytes = Buffer.from('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    mockLibraryCreate.mockImplementationOnce(async ({ data }: { data: Record<string, unknown> }) => {
      createdTestFiles.push(String(data.fileUrl));
      return { id: resourceId, ...data };
    });

    const uploadRes = await request(app)
      .post('/api/admin/library')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('titleAmharic', 'ውዳሴ ማርያም ዜማ')
      .field('titleEnglish', 'Widase Mariam Zema')
      .field('category', 'ZEMA')
      .field('isPublished', 'true')
      .attach('file', audioBytes, {
        filename: 'widase.mp3',
        contentType: 'audio/mpeg',
      });

    expect(uploadRes.status).toBe(201);
    const savedFileKey = uploadRes.body.resource.fileUrl as string;
    expect(fs.existsSync(resolveLibraryFilePath(savedFileKey))).toBe(true);
    expect(mockAuditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'LITURGICAL_RESOURCE_CREATED' }),
      }),
    );

    // Approved deacon streams HTTP Range (206 Partial Content)
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconId,
      email: 'deacon@mahbere.org',
      fullName: 'Deacon Dawit',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockLibraryFindUnique.mockResolvedValueOnce({
      id: resourceId,
      titleEnglish: 'Widase Mariam Zema',
      mediaType: 'AUDIO',
      fileUrl: savedFileKey,
      mimeType: 'audio/mpeg',
      isPublished: true,
    });

    const rangeRes = await request(app)
      .get(`/api/deacon/library/${resourceId}/file`)
      .set('Authorization', `Bearer ${deaconToken}`)
      .set('Range', 'bytes=0-9');

    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers['content-range']).toBe(
      `bytes 0-9/${audioBytes.length}`,
    );
    expect(rangeRes.headers['accept-ranges']).toBe('bytes');
    expect(Buffer.from(rangeRes.body as Buffer).toString('utf8')).toBe(
      '0123456789',
    );

    // Approved deacon downloads full file (?download=1 -> 200 attachment)
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconId,
      email: 'deacon@mahbere.org',
      fullName: 'Deacon Dawit',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockLibraryFindUnique.mockResolvedValueOnce({
      id: resourceId,
      titleEnglish: 'Widase Mariam Zema',
      mediaType: 'AUDIO',
      fileUrl: savedFileKey,
      mimeType: 'audio/mpeg',
      isPublished: true,
    });

    const dlRes = await request(app)
      .get(`/api/deacon/library/${resourceId}/file?download=1`)
      .set('Authorization', `Bearer ${deaconToken}`);

    expect(dlRes.status).toBe(200);
    expect(dlRes.headers['content-disposition']).toContain('attachment;');

    // Admin deletes resource -> DB & disk file removed
    mockUserFindUnique.mockResolvedValueOnce({
      id: adminId,
      email: 'admin@mahbere.org',
      fullName: 'Admin',
      fullNameAm: null,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    mockLibraryFindUnique.mockResolvedValueOnce({
      id: resourceId,
      titleEnglish: 'Widase Mariam Zema',
      mediaType: 'AUDIO',
      fileUrl: savedFileKey,
    });

    const delRes = await request(app)
      .delete(`/api/admin/library/${resourceId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.deleted).toBe(true);
    expect(fs.existsSync(resolveLibraryFilePath(savedFileKey))).toBe(false);
  });
});

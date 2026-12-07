import { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const mockS3Send = vi.fn();

vi.mock('@aws-sdk/client-s3', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@aws-sdk/client-s3')>();
  class MockS3Client extends actual.S3Client {
    override send = mockS3Send as unknown as actual.S3Client['send'];
  }
  return {
    ...actual,
    S3Client: MockS3Client,
  };
});

const mockUserFindUnique = vi.fn();
const mockLibraryFindUnique = vi.fn();
const mockLibraryFindFirst = vi.fn();
const mockLibraryCreate = vi.fn();
const mockLibraryDelete = vi.fn();
const mockMewachoFindUnique = vi.fn();
const mockMewachoFindFirst = vi.fn();
const mockMewachoCreate = vi.fn();
const mockAuditCreate = vi.fn();

const mockTx = {
  liturgicalResource: {
    create: mockLibraryCreate,
    delete: mockLibraryDelete,
  },
  mewachoContribution: {
    findUnique: mockMewachoFindUnique,
    findFirst: mockMewachoFindFirst,
    create: mockMewachoCreate,
  },
  auditLog: {
    create: mockAuditCreate,
  },
};

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: { findUnique: mockUserFindUnique },
    liturgicalResource: {
      findUnique: mockLibraryFindUnique,
      findFirst: mockLibraryFindFirst,
    },
    mewachoContribution: {
      findUnique: mockMewachoFindUnique,
      findFirst: mockMewachoFindFirst,
    },
    auditLog: { create: mockAuditCreate },
    $transaction: vi.fn((cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
    $disconnect: vi.fn(),
  },
}));

describe('Backblaze B2 Private Bucket Presigned Uploads, Range Streaming & Security', () => {
  const adminId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const deaconId = '11111111-1111-4111-8111-111111111111';
  const otherDeaconId = '22222222-2222-4222-8222-222222222222';
  const resourceId = '88888888-8888-4888-8888-888888888888';
  const contribId = '77777777-7777-4777-8777-777777777777';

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
    process.env.B2_ENDPOINT = 'https://s3.eu-central-003.backblazeb2.com';
    process.env.B2_REGION = 'eu-central-003';
    process.env.B2_BUCKET_NAME = 'mahbere-private-test';
    process.env.B2_KEY_ID = '003testkeyid0000000001';
    process.env.B2_APPLICATION_KEY = 'K003TestApplicationKeyNotARealSecret';
  });

  afterAll(() => {
    delete process.env.B2_ENDPOINT;
    delete process.env.B2_REGION;
    delete process.env.B2_BUCKET_NAME;
    delete process.env.B2_KEY_ID;
    delete process.env.B2_APPLICATION_KEY;
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated, unauthorized, oversized, and invalid-MIME presign requests', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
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

    // Unauthenticated blocked (401)
    const unauth = await request(app)
      .post('/api/deacon/mewacho/presign-upload')
      .send({ mimeType: 'image/png', fileSizeBytes: 1024 });
    expect(unauth.status).toBe(401);

    // Non-admin blocked from library presign (403)
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconId,
      email: 'deacon@mahbere.org',
      fullName: 'Dn. Dawit',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    const nonAdminLib = await request(app)
      .post('/api/admin/library/presign-upload')
      .set('Authorization', `Bearer ${deaconToken}`)
      .send({ mimeType: 'application/pdf', fileSizeBytes: 1024 });
    expect(nonAdminLib.status).toBe(403);

    // Receipt > 10 MB rejected (400)
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconId,
      email: 'deacon@mahbere.org',
      fullName: 'Dn. Dawit',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    const bigReceipt = await request(app)
      .post('/api/deacon/mewacho/presign-upload')
      .set('Authorization', `Bearer ${deaconToken}`)
      .send({ mimeType: 'image/jpeg', fileSizeBytes: 11 * 1024 * 1024 });
    expect(bigReceipt.status).toBe(400);

    // Invalid receipt MIME rejected (400)
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconId,
      email: 'deacon@mahbere.org',
      fullName: 'Dn. Dawit',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    const badReceiptMime = await request(app)
      .post('/api/deacon/mewacho/presign-upload')
      .set('Authorization', `Bearer ${deaconToken}`)
      .send({ mimeType: 'application/x-msdownload', fileSizeBytes: 512 });
    expect(badReceiptMime.status).toBe(400);

    // PDF > 50 MB rejected (400), Video <= 150 MB allowed (200), Video > 150 MB rejected (400)
    for (const [mimeType, size, expectedStatus] of [
      ['application/pdf', 55 * 1024 * 1024, 400],
      ['video/mp4', 151 * 1024 * 1024, 400],
      ['video/mp4', 145 * 1024 * 1024, 200],
    ] as const) {
      mockUserFindUnique.mockResolvedValueOnce({
        id: adminId,
        email: 'admin@mahbere.org',
        fullName: 'Admin',
        fullNameAm: null,
        role: 'ADMIN',
        status: 'APPROVED',
      });
      const res = await request(app)
        .post('/api/admin/library/presign-upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ mimeType, fileSizeBytes: size });
      expect(res.status).toBe(expectedStatus);
      if (expectedStatus === 200) {
        expect(res.body.mode).toBe('presigned');
        expect(res.body.objectKey).toMatch(/^library\/[0-9a-f-]{36}\.mp4$/);
        expect(res.body.expiresInSeconds).toBe(900);
        expect(typeof res.body.expiresAt).toBe('string');
        expect(res.body.uploadUrl).toContain('X-Amz-Expires=900');
        expect(res.body.uploadUrl).toContain('s3.eu-central-003.backblazeb2.com');
      }
    }
  });

  it('verifies B2 object existence, blocks unsafe/duplicate keys, serves presigned URLs & HTTP Range streams across restart', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { resetB2ClientForTests } = await import('../src/services/storage.service.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const adminToken = signAccessToken({
      sub: adminId,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    const deaconToken = signAccessToken({
      sub: deaconId,
      role: 'DEACON',
      status: 'APPROVED',
    });

    const validVideoKey = 'library/11111111-2222-4333-8444-555555555555.mp4';

    // Reject path traversal key (400)
    mockUserFindUnique.mockResolvedValueOnce({
      id: adminId,
      email: 'admin@mahbere.org',
      fullName: 'Admin',
      fullNameAm: null,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    const traversalRes = await request(app)
      .post('/api/admin/library')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        titleAmharic: 'ትምህርት',
        titleEnglish: 'Traversal Test',
        category: 'METSAHFT',
        objectKey: '../secrets/.env',
      });
    expect(traversalRes.status).toBe(400);

    // Reject missing B2 object on create (404)
    mockUserFindUnique.mockResolvedValueOnce({
      id: adminId,
      email: 'admin@mahbere.org',
      fullName: 'Admin',
      fullNameAm: null,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    mockLibraryFindFirst.mockResolvedValueOnce(null);
    mockS3Send.mockRejectedValueOnce({ $metadata: { httpStatusCode: 404 }, name: 'NotFound' });
    const missingCreateRes = await request(app)
      .post('/api/admin/library')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        titleAmharic: 'ቪዲዮ',
        titleEnglish: 'Missing Object Video',
        category: 'ZEMA',
        objectKey: validVideoKey,
      });
    expect(missingCreateRes.status).toBe(404);

    // Reject duplicate objectKey already linked to another resource (409)
    mockUserFindUnique.mockResolvedValueOnce({
      id: adminId,
      email: 'admin@mahbere.org',
      fullName: 'Admin',
      fullNameAm: null,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    mockLibraryFindFirst.mockResolvedValueOnce({ id: 'existing-resource-id' });
    const dupRes = await request(app)
      .post('/api/admin/library')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        titleAmharic: 'ቪዲዮ',
        titleEnglish: 'Duplicate Key',
        category: 'ZEMA',
        objectKey: validVideoKey,
      });
    expect(dupRes.status).toBe(409);

    // Successful create after HeadObject confirms video/mp4
    mockUserFindUnique.mockResolvedValueOnce({
      id: adminId,
      email: 'admin@mahbere.org',
      fullName: 'Admin',
      fullNameAm: null,
      role: 'ADMIN',
      status: 'APPROVED',
    });
    mockLibraryFindFirst.mockResolvedValueOnce(null);
    mockS3Send.mockResolvedValueOnce({
      ContentLength: 1024 * 1024,
      ContentType: 'video/mp4',
      ETag: '"abc123"',
    });
    mockLibraryCreate.mockImplementationOnce(async ({ data }: { data: Record<string, unknown> }) => ({
      id: resourceId,
      ...data,
    }));

    const okCreate = await request(app)
      .post('/api/admin/library')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        titleAmharic: 'የቅዳሴ ትምህርት',
        titleEnglish: 'Liturgy Video',
        category: 'ZEMA',
        objectKey: validVideoKey,
        isPublished: true,
      });
    expect(okCreate.status).toBe(201);
    expect(okCreate.body.resource.fileUrl).toBe(validVideoKey);
    expect(okCreate.body.resource.mediaType).toBe('VIDEO');

    // Simulate backend restart (clear cached S3 client, re-create Express app)
    resetB2ClientForTests();
    const restartedApp = createApp();

    // Presigned GET URL (?format=url) succeeds after restart with 3600s default expiry
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconId,
      email: 'deacon@mahbere.org',
      fullName: 'Dn. Dawit',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockLibraryFindUnique.mockResolvedValueOnce({
      id: resourceId,
      titleEnglish: 'Liturgy Video',
      mediaType: 'VIDEO',
      fileUrl: validVideoKey,
      mimeType: 'video/mp4',
      isPublished: true,
    });
    mockS3Send.mockResolvedValueOnce({
      ContentLength: 1024 * 1024,
      ContentType: 'video/mp4',
      ETag: '"abc123"',
    });

    const urlRes = await request(restartedApp)
      .get(`/api/deacon/library/${resourceId}/file?format=url`)
      .set('Authorization', `Bearer ${deaconToken}`);
    expect(urlRes.status).toBe(200);
    expect(urlRes.body.expiresInSeconds).toBe(3600);
    expect(typeof urlRes.body.expiresAt).toBe('string');
    expect(urlRes.body.url).toContain('X-Amz-Expires=3600');
    expect(urlRes.body.url).toContain(encodeURIComponent('video/mp4'));
    expect(mockS3Send.mock.calls[mockS3Send.mock.calls.length - 1]?.[0]).toBeInstanceOf(
      HeadObjectCommand,
    );

    // HTTP Range stream proxy (206 Partial Content) from B2
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconId,
      email: 'deacon@mahbere.org',
      fullName: 'Dn. Dawit',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockLibraryFindUnique.mockResolvedValueOnce({
      id: resourceId,
      titleEnglish: 'Liturgy Video',
      mediaType: 'VIDEO',
      fileUrl: validVideoKey,
      mimeType: 'video/mp4',
      isPublished: true,
    });
    mockS3Send.mockResolvedValueOnce({
      Body: Readable.from(Buffer.from('VIDEOBYTES')),
      ContentLength: 10,
      ContentRange: 'bytes 0-9/1048576',
      ContentType: 'video/mp4',
    });

    const rangeRes = await request(restartedApp)
      .get(`/api/deacon/library/${resourceId}/file`)
      .set('Authorization', `Bearer ${deaconToken}`)
      .set('Range', 'bytes=0-9');
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers['accept-ranges']).toBe('bytes');
    expect(rangeRes.headers['content-range']).toBe('bytes 0-9/1048576');
    expect(Buffer.from(rangeRes.body as Buffer).toString('utf8')).toBe('VIDEOBYTES');
    expect(mockS3Send.mock.calls[mockS3Send.mock.calls.length - 1]?.[0]).toBeInstanceOf(
      GetObjectCommand,
    );

    // Receipt ownership check still blocks other deacons (403)
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconId,
      email: 'deacon@mahbere.org',
      fullName: 'Dn. Dawit',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockMewachoFindUnique.mockResolvedValueOnce({
      id: contribId,
      deaconId: otherDeaconId,
      receiptImageUrl: 'receipts/99999999-9999-4999-8999-999999999999.png',
    });
    const forbiddenReceipt = await request(restartedApp)
      .get(`/api/deacon/mewacho/${contribId}/receipt?format=url`)
      .set('Authorization', `Bearer ${deaconToken}`);
    expect(forbiddenReceipt.status).toBe(403);

    // Delete removes object from B2 via DeleteObjectCommand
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
      titleEnglish: 'Liturgy Video',
      mediaType: 'VIDEO',
      fileUrl: validVideoKey,
    });
    mockS3Send.mockResolvedValueOnce({});
    const delRes = await request(restartedApp)
      .delete(`/api/admin/library/${resourceId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(mockS3Send.mock.calls[mockS3Send.mock.calls.length - 1]?.[0]).toBeInstanceOf(
      DeleteObjectCommand,
    );
  });

  it('rejects partial B2 configuration in loadEnv so misconfigured deploys fail fast', async () => {
    const { loadEnv } = await import('../src/config/env.js');
    expect(() =>
      loadEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
        JWT_ACCESS_SECRET: '12345678901234567890123456789012',
        JWT_REFRESH_SECRET: '12345678901234567890123456789012',
        BOT_INTERNAL_API_KEY: '12345678901234567890123456789012',
        BOT_HMAC_SECRET: '12345678901234567890123456789012',
        B2_BUCKET_NAME: 'only-bucket-set',
      }),
    ).toThrow(/Invalid environment configuration/);
  });

  it('supports configurable upload/download presigned expirations and rejects out-of-range values', async () => {
    const { loadEnv } = await import('../src/config/env.js');
    const {
      createPresignedUploadUrl,
      createPresignedDownloadUrl,
      resolveUploadExpiresSeconds,
      resolveDownloadExpiresSeconds,
    } = await import('../src/services/storage.service.js');

    const baseEnv = {
      NODE_ENV: 'production' as const,
      DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
      JWT_ACCESS_SECRET: '12345678901234567890123456789012',
      JWT_REFRESH_SECRET: '12345678901234567890123456789012',
      BOT_INTERNAL_API_KEY: '12345678901234567890123456789012',
      BOT_HMAC_SECRET: '12345678901234567890123456789012',
    };

    const customEnv = loadEnv({
      ...baseEnv,
      B2_PRESIGN_UPLOAD_EXPIRES_SECONDS: '1200',
      B2_PRESIGN_DOWNLOAD_EXPIRES_SECONDS: '7200',
    });
    expect(customEnv.B2_PRESIGN_UPLOAD_EXPIRES_SECONDS).toBe(1200);
    expect(customEnv.B2_PRESIGN_DOWNLOAD_EXPIRES_SECONDS).toBe(7200);

    for (const badEnv of [
      { ...baseEnv, B2_PRESIGN_UPLOAD_EXPIRES_SECONDS: '30' },
      { ...baseEnv, B2_PRESIGN_UPLOAD_EXPIRES_SECONDS: '7200' },
      { ...baseEnv, B2_PRESIGN_DOWNLOAD_EXPIRES_SECONDS: '15' },
      { ...baseEnv, B2_PRESIGN_DOWNLOAD_EXPIRES_SECONDS: '100000' },
      { ...baseEnv, B2_PRESIGN_DOWNLOAD_EXPIRES_SECONDS: 'not-a-number' },
    ]) {
      expect(() => loadEnv(badEnv)).toThrow(/Invalid environment configuration/);
    }

    try {
      process.env.B2_PRESIGN_UPLOAD_EXPIRES_SECONDS = '1200';
      process.env.B2_PRESIGN_DOWNLOAD_EXPIRES_SECONDS = '7200';

      expect(resolveUploadExpiresSeconds()).toBe(1200);
      expect(resolveDownloadExpiresSeconds()).toBe(7200);

      const uploadSigned = await createPresignedUploadUrl({
        scope: 'library',
        ext: 'mp3',
        contentType: 'audio/mpeg',
        contentLength: 1024 * 1024,
      });
      expect(uploadSigned.expiresInSeconds).toBe(1200);
      expect(uploadSigned.uploadUrl).toContain('X-Amz-Expires=1200');
      expect(Date.parse(uploadSigned.expiresAt)).toBeGreaterThan(Date.now());

      mockS3Send.mockResolvedValueOnce({
        ContentLength: 1024 * 1024,
        ContentType: 'audio/mpeg',
        ETag: '"etag-custom"',
      });
      const downloadSigned = await createPresignedDownloadUrl({
        key: 'library/11111111-1111-4111-8111-111111111111.mp3',
        contentType: 'audio/mpeg',
      });
      expect(downloadSigned.expiresInSeconds).toBe(7200);
      expect(downloadSigned.url).toContain('X-Amz-Expires=7200');
      expect(Date.parse(downloadSigned.expiresAt)).toBeGreaterThan(Date.now());
    } finally {
      delete process.env.B2_PRESIGN_UPLOAD_EXPIRES_SECONDS;
      delete process.env.B2_PRESIGN_DOWNLOAD_EXPIRES_SECONDS;
    }
  });

  it('allows authorized media URL renewal, re-checks access control, and handles expired/missing B2 responses safely', async () => {
    const { signAccessToken } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    const deaconToken = signAccessToken({
      sub: deaconId,
      role: 'DEACON',
      status: 'APPROVED',
    });
    const audioKey = 'library/22222222-2222-4222-8222-222222222222.mp3';

    // 1. Authorized renewal succeeds and returns fresh presigned URL with 3600s expiry
    for (let attempt = 0; attempt < 2; attempt += 1) {
      mockUserFindUnique.mockResolvedValueOnce({
        id: deaconId,
        email: 'deacon@mahbere.org',
        fullName: 'Dn. Dawit',
        fullNameAm: null,
        role: 'DEACON',
        status: 'APPROVED',
      });
      mockLibraryFindUnique.mockResolvedValueOnce({
        id: resourceId,
        titleEnglish: 'Hymn Audio',
        mediaType: 'AUDIO',
        fileUrl: audioKey,
        mimeType: 'audio/mpeg',
        isPublished: true,
      });
      mockS3Send.mockResolvedValueOnce({
        ContentLength: 2048,
        ContentType: 'audio/mpeg',
        ETag: '"etag-audio"',
      });

      const renewRes = await request(app)
        .get(`/api/deacon/library/${resourceId}/file?format=url`)
        .set('Authorization', `Bearer ${deaconToken}`);
      expect(renewRes.status).toBe(200);
      expect(renewRes.body.expiresInSeconds).toBe(3600);
      expect(renewRes.body.url).toContain('X-Amz-Expires=3600');
      expect(renewRes.body.url).not.toContain(process.env.B2_APPLICATION_KEY);
    }

    // 2. Unauthenticated renewal blocked (401)
    const unauthRenew = await request(app).get(
      `/api/deacon/library/${resourceId}/file?format=url`,
    );
    expect(unauthRenew.status).toBe(401);

    // 3. Suspended user blocked from renewing URL (403)
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconId,
      email: 'deacon@mahbere.org',
      fullName: 'Dn. Dawit',
      fullNameAm: null,
      role: 'DEACON',
      status: 'SUSPENDED',
    });
    const suspendedRenew = await request(app)
      .get(`/api/deacon/library/${resourceId}/file?format=url`)
      .set('Authorization', `Bearer ${deaconToken}`);
    expect(suspendedRenew.status).toBe(403);

    // 4. Unpublished resource blocked during renewal (404/403)
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconId,
      email: 'deacon@mahbere.org',
      fullName: 'Dn. Dawit',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockLibraryFindUnique.mockResolvedValueOnce({
      id: resourceId,
      titleEnglish: 'Hymn Audio',
      mediaType: 'AUDIO',
      fileUrl: audioKey,
      mimeType: 'audio/mpeg',
      isPublished: false,
    });
    const unpublishedRenew = await request(app)
      .get(`/api/deacon/library/${resourceId}/file?format=url`)
      .set('Authorization', `Bearer ${deaconToken}`);
    expect(unpublishedRenew.status).toBe(404);

    // 5. Missing B2 object returns clean 404 instead of crashing or leaking internal details
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconId,
      email: 'deacon@mahbere.org',
      fullName: 'Dn. Dawit',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockLibraryFindUnique.mockResolvedValueOnce({
      id: resourceId,
      titleEnglish: 'Hymn Audio',
      mediaType: 'AUDIO',
      fileUrl: audioKey,
      mimeType: 'audio/mpeg',
      isPublished: true,
    });
    mockS3Send.mockRejectedValueOnce(
      Object.assign(new Error('NotFound'), {
        name: 'NotFound',
        $metadata: { httpStatusCode: 404 },
      }),
    );
    const missingObjRes = await request(app)
      .get(`/api/deacon/library/${resourceId}/file?format=url`)
      .set('Authorization', `Bearer ${deaconToken}`);
    expect(missingObjRes.status).toBe(404);

    // 6. Expired/rejected B2 response during stream returns safe error without leaking B2 secrets
    mockUserFindUnique.mockResolvedValueOnce({
      id: deaconId,
      email: 'deacon@mahbere.org',
      fullName: 'Dn. Dawit',
      fullNameAm: null,
      role: 'DEACON',
      status: 'APPROVED',
    });
    mockLibraryFindUnique.mockResolvedValueOnce({
      id: resourceId,
      titleEnglish: 'Hymn Audio',
      mediaType: 'AUDIO',
      fileUrl: audioKey,
      mimeType: 'audio/mpeg',
      isPublished: true,
    });
    mockS3Send.mockRejectedValueOnce(
      Object.assign(new Error('Request has expired'), {
        name: 'AccessDenied',
        Code: 'AccessDenied',
        $metadata: { httpStatusCode: 403 },
      }),
    );
    const expiredStreamRes = await request(app)
      .get(`/api/deacon/library/${resourceId}/file`)
      .set('Authorization', `Bearer ${deaconToken}`);
    expect(expiredStreamRes.status).toBe(500);
    expect(JSON.stringify(expiredStreamRes.body)).not.toContain(
      process.env.B2_APPLICATION_KEY,
    );
  });
});

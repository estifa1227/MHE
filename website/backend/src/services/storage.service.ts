import crypto from 'node:crypto';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  PresignDownloadExpiresSchema,
  PresignUploadExpiresSchema,
  env,
} from '../config/env.js';
import { BadRequestError, NotFoundError } from '../lib/errors.js';
import {
  LIBRARY_UPLOAD_DIR,
  removeLibraryFileSafe,
  resolveLibraryFilePath,
} from '../middleware/libraryUpload.js';
import {
  deleteReceiptFileSafe,
  resolveReceiptFilePath,
} from '../middleware/receiptUpload.js';

export type StorageScope = 'receipts' | 'library';

const B2_KEY_PATTERN =
  /^(receipts|library)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]{1,8}$/i;

let cachedClient: S3Client | null = null;
let cachedConfigKey = '';

export function isB2Configured(): boolean {
  return Boolean(
    env.B2_ENDPOINT &&
      env.B2_REGION &&
      env.B2_BUCKET_NAME &&
      env.B2_KEY_ID &&
      env.B2_APPLICATION_KEY,
  );
}

/**
 * Returns a configured S3Client for Backblaze B2 private buckets.
 * Uses `requestChecksumCalculation: 'WHEN_REQUIRED'` and `responseChecksumValidation: 'WHEN_REQUIRED'`
 * so browser direct presigned PUT uploads do not fail B2 checksum header checks.
 */
export function getB2Client(): S3Client {
  if (!isB2Configured()) {
    throw new Error('Backblaze B2 storage is not configured');
  }

  const configKey = `${env.B2_ENDPOINT}|${env.B2_REGION}|${env.B2_BUCKET_NAME}|${env.B2_KEY_ID}`;
  if (!cachedClient || cachedConfigKey !== configKey) {
    cachedClient = new S3Client({
      region: env.B2_REGION!,
      endpoint: env.B2_ENDPOINT!,
      credentials: {
        accessKeyId: env.B2_KEY_ID!,
        secretAccessKey: env.B2_APPLICATION_KEY!,
      },
      forcePathStyle: true,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
    cachedConfigKey = configKey;
  }

  return cachedClient;
}

export function resetB2ClientForTests(): void {
  cachedClient = null;
  cachedConfigKey = '';
}

export function isB2ObjectKey(key: string): boolean {
  return B2_KEY_PATTERN.test(key);
}

export function assertSafeB2ObjectKey(
  key: string,
  expectedScope?: StorageScope,
): string {
  const trimmed = key.trim();
  if (!B2_KEY_PATTERN.test(trimmed)) {
    throw new BadRequestError('Invalid storage object key format');
  }
  if (expectedScope && !trimmed.startsWith(`${expectedScope}/`)) {
    throw new BadRequestError(
      `Storage object key must belong to the ${expectedScope} namespace`,
    );
  }
  return trimmed;
}

export function generateB2ObjectKey(scope: StorageScope, ext: string): string {
  const cleanExt = ext.startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
  return `${scope}/${crypto.randomUUID()}${cleanExt}`;
}

export interface PresignedUploadResult {
  objectKey: string;
  uploadUrl: string;
  method: 'PUT';
  requiredHeaders: {
    'Content-Type': string;
  };
  expiresInSeconds: number;
  expiresAt: string;
}

export function resolveUploadExpiresSeconds(): number {
  const raw = process.env.B2_PRESIGN_UPLOAD_EXPIRES_SECONDS;
  if (raw !== undefined && raw !== '') {
    return PresignUploadExpiresSchema.parse(raw);
  }
  return env.B2_PRESIGN_UPLOAD_EXPIRES_SECONDS;
}

export function resolveDownloadExpiresSeconds(): number {
  const raw = process.env.B2_PRESIGN_DOWNLOAD_EXPIRES_SECONDS;
  if (raw !== undefined && raw !== '') {
    return PresignDownloadExpiresSchema.parse(raw);
  }
  return env.B2_PRESIGN_DOWNLOAD_EXPIRES_SECONDS;
}

export async function createPresignedUploadUrl(params: {
  scope: StorageScope;
  ext: string;
  contentType: string;
  contentLength: number;
}): Promise<PresignedUploadResult> {
  const objectKey = generateB2ObjectKey(params.scope, params.ext);
  const client = getB2Client();

  const command = new PutObjectCommand({
    Bucket: env.B2_BUCKET_NAME!,
    Key: objectKey,
    ContentType: params.contentType,
    ContentLength: params.contentLength,
  });

  const expiresIn = resolveUploadExpiresSeconds();
  const uploadUrl = await getSignedUrl(client, command, { expiresIn });
  const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

  return {
    objectKey,
    uploadUrl,
    method: 'PUT',
    requiredHeaders: {
      'Content-Type': params.contentType,
    },
    expiresInSeconds: expiresIn,
    expiresAt,
  };
}

export interface StorageObjectMetadata {
  contentLength: number;
  contentType: string | null;
  eTag: string | null;
}

export async function headB2Object(
  key: string,
): Promise<StorageObjectMetadata | null> {
  const safeKey = assertSafeB2ObjectKey(key);
  const client = getB2Client();

  try {
    const res = await client.send(
      new HeadObjectCommand({
        Bucket: env.B2_BUCKET_NAME!,
        Key: safeKey,
      }),
    );
    return {
      contentLength: Number(res.ContentLength ?? 0),
      contentType: res.ContentType ?? null,
      eTag: res.ETag ?? null,
    };
  } catch (err: unknown) {
    const status =
      (err as { $metadata?: { httpStatusCode?: number }; name?: string })
        ?.$metadata?.httpStatusCode;
    const name = (err as { name?: string })?.name;
    if (status === 404 || name === 'NotFound' || name === 'NoSuchKey') {
      return null;
    }
    throw err;
  }
}

export async function createPresignedDownloadUrl(params: {
  key: string;
  dispositionFilename?: string;
  download?: boolean;
  contentType?: string | null;
}): Promise<{
  url: string;
  contentType: string;
  fileSizeBytes: number;
  expiresInSeconds: number;
  expiresAt: string;
}> {
  const safeKey = assertSafeB2ObjectKey(params.key);
  const head = await headB2Object(safeKey);
  if (!head) {
    throw new NotFoundError('Requested file was not found in cloud storage.');
  }

  const client = getB2Client();
  const contentType =
    params.contentType || head.contentType || 'application/octet-stream';
  const dispositionType = params.download ? 'attachment' : 'inline';
  const safeFilename = params.dispositionFilename
    ? params.dispositionFilename.replace(/[^a-zA-Z0-9._-]+/g, '_')
    : safeKey.split('/').pop() || 'file';

  const command = new GetObjectCommand({
    Bucket: env.B2_BUCKET_NAME!,
    Key: safeKey,
    ResponseContentType: contentType,
    ResponseContentDisposition: `${dispositionType}; filename="${safeFilename}"`,
  });

  const expiresIn = resolveDownloadExpiresSeconds();
  const url = await getSignedUrl(client, command, { expiresIn });
  const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

  return {
    url,
    contentType,
    fileSizeBytes: head.contentLength,
    expiresInSeconds: expiresIn,
    expiresAt,
  };
}

export async function putFileToB2FromDisk(params: {
  scope: StorageScope;
  localFilePath: string;
  ext: string;
  contentType: string;
}): Promise<string> {
  const objectKey = generateB2ObjectKey(params.scope, params.ext);
  const client = getB2Client();
  const stat = await fs.promises.stat(params.localFilePath);
  const stream = fs.createReadStream(params.localFilePath);

  await client.send(
    new PutObjectCommand({
      Bucket: env.B2_BUCKET_NAME!,
      Key: objectKey,
      Body: stream,
      ContentType: params.contentType,
      ContentLength: stat.size,
    }),
  );

  return objectKey;
}

export async function getB2ObjectStream(params: {
  key: string;
  range?: string;
}): Promise<{
  stream: Readable;
  statusCode: number;
  contentLength?: number;
  contentRange?: string;
  contentType?: string;
}> {
  const safeKey = assertSafeB2ObjectKey(params.key);
  const client = getB2Client();

  try {
    const res = await client.send(
      new GetObjectCommand({
        Bucket: env.B2_BUCKET_NAME!,
        Key: safeKey,
        ...(params.range ? { Range: params.range } : {}),
      }),
    );

    if (!res.Body) {
      throw new NotFoundError('Requested file body is empty.');
    }

    const stream =
      res.Body instanceof Readable
        ? res.Body
        : Readable.fromWeb(res.Body.transformToWebStream() as any);

    return {
      stream,
      statusCode: res.ContentRange ? 206 : 200,
      contentLength:
        res.ContentLength !== undefined ? Number(res.ContentLength) : undefined,
      contentRange: res.ContentRange,
      contentType: res.ContentType,
    };
  } catch (err: unknown) {
    const status = (err as { $metadata?: { httpStatusCode?: number } })
      ?.$metadata?.httpStatusCode;
    const name = (err as { name?: string })?.name;
    if (status === 404 || name === 'NotFound' || name === 'NoSuchKey') {
      throw new NotFoundError('Requested file was not found in cloud storage.');
    }
    throw err;
  }
}

export async function deleteStoredFileSafe(
  scope: StorageScope,
  fileKey: string | null | undefined,
): Promise<void> {
  if (!fileKey) return;

  if (isB2ObjectKey(fileKey) && isB2Configured()) {
    try {
      const client = getB2Client();
      await client.send(
        new DeleteObjectCommand({
          Bucket: env.B2_BUCKET_NAME!,
          Key: fileKey,
        }),
      );
    } catch {
      // Ignore missing or already-deleted remote object
    }
    return;
  }

  if (scope === 'receipts') {
    await deleteReceiptFileSafe(fileKey);
  } else {
    await removeLibraryFileSafe(fileKey);
  }
}

export function resolveLocalFallbackPath(
  scope: StorageScope,
  fileKey: string,
): string {
  if (scope === 'receipts') {
    return resolveReceiptFilePath(fileKey);
  }
  return resolveLibraryFilePath(fileKey);
}

export function ensureLocalUploadDirExists(): void {
  fs.mkdirSync(LIBRARY_UPLOAD_DIR, { recursive: true });
}

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { BadRequestError } from '../lib/errors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const RECEIPT_UPLOAD_DIR = path.resolve(
  __dirname,
  '..',
  '..',
  'uploads',
  'receipts',
);

fs.mkdirSync(RECEIPT_UPLOAD_DIR, { recursive: true });

export const MAX_RECEIPT_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_RECEIPT_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

const CANONICAL_RECEIPT_MIME: Record<string, string> = {
  'image/jpeg': 'image/jpeg',
  'image/jpg': 'image/jpeg',
  'image/png': 'image/png',
  'image/webp': 'image/webp',
  'application/pdf': 'application/pdf',
};

export function getAllowedReceiptMimeInfo(
  mime: string,
): { ext: string; canonicalMime: string; maxBytes: number } | null {
  const key = mime.toLowerCase();
  const ext = ALLOWED_RECEIPT_MIME_EXT[key];
  const canonicalMime = CANONICAL_RECEIPT_MIME[key];
  if (!ext || !canonicalMime) return null;
  return { ext, canonicalMime, maxBytes: MAX_RECEIPT_BYTES };
}

export function resolveReceiptFilePath(fileKey: string): string {
  const safeBase = path.basename(fileKey);
  const resolved = path.resolve(RECEIPT_UPLOAD_DIR, safeBase);
  if (!resolved.startsWith(RECEIPT_UPLOAD_DIR + path.sep)) {
    throw new BadRequestError('Invalid receipt file path');
  }
  return resolved;
}

export async function deleteReceiptFileSafe(
  fileKey: string | null | undefined,
): Promise<void> {
  if (!fileKey) return;
  try {
    const filePath = resolveReceiptFilePath(fileKey);
    await fs.promises.unlink(filePath);
  } catch {
    // Ignore missing file on disk
  }
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(RECEIPT_UPLOAD_DIR, { recursive: true });
    cb(null, RECEIPT_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_RECEIPT_MIME_EXT[file.mimetype.toLowerCase()] ?? '.bin';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_RECEIPT_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_RECEIPT_MIME_EXT[file.mimetype.toLowerCase()]) {
      cb(
        new BadRequestError(
          'Unsupported receipt file type. Allowed formats: JPG, PNG, WebP, or PDF.',
        ),
      );
      return;
    }
    cb(null, true);
  },
});

/**
 * Supports both `multipart/form-data` (with optional `receipt` file) and
 * plain `application/json` payloads cleanly.
 */
export function handleOptionalReceiptUpload(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const contentType = req.headers['content-type'] ?? '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    next();
    return;
  }

  upload.single('receipt')(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(
          new BadRequestError(
            'Receipt file exceeds the maximum allowed size of 10 MB.',
          ),
        );
        return;
      }
      next(new BadRequestError(`Receipt upload error: ${err.message}`));
      return;
    }
    next(err);
  });
}

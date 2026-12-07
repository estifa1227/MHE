import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { LiturgicalMediaType } from '@prisma/client';
import { BadRequestError } from '../lib/errors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const LIBRARY_UPLOAD_DIR = path.resolve(
  __dirname,
  '..',
  '..',
  'uploads',
  'library',
);

fs.mkdirSync(LIBRARY_UPLOAD_DIR, { recursive: true });

export const MAX_PDF_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_MEDIA_BYTES = 150 * 1024 * 1024; // 150 MB

interface AllowedMimeInfo {
  ext: string;
  mediaType: LiturgicalMediaType;
  maxBytes: number;
  canonicalMime: string;
}

const ALLOWED_MIME_MAP: Record<string, AllowedMimeInfo> = {
  'application/pdf': {
    ext: '.pdf',
    mediaType: LiturgicalMediaType.PDF,
    maxBytes: MAX_PDF_BYTES,
    canonicalMime: 'application/pdf',
  },
  'audio/mpeg': {
    ext: '.mp3',
    mediaType: LiturgicalMediaType.AUDIO,
    maxBytes: MAX_MEDIA_BYTES,
    canonicalMime: 'audio/mpeg',
  },
  'audio/mp3': {
    ext: '.mp3',
    mediaType: LiturgicalMediaType.AUDIO,
    maxBytes: MAX_MEDIA_BYTES,
    canonicalMime: 'audio/mpeg',
  },
  'audio/mp4': {
    ext: '.m4a',
    mediaType: LiturgicalMediaType.AUDIO,
    maxBytes: MAX_MEDIA_BYTES,
    canonicalMime: 'audio/mp4',
  },
  'audio/x-m4a': {
    ext: '.m4a',
    mediaType: LiturgicalMediaType.AUDIO,
    maxBytes: MAX_MEDIA_BYTES,
    canonicalMime: 'audio/mp4',
  },
  'audio/aac': {
    ext: '.m4a',
    mediaType: LiturgicalMediaType.AUDIO,
    maxBytes: MAX_MEDIA_BYTES,
    canonicalMime: 'audio/aac',
  },
  'audio/wav': {
    ext: '.wav',
    mediaType: LiturgicalMediaType.AUDIO,
    maxBytes: MAX_MEDIA_BYTES,
    canonicalMime: 'audio/wav',
  },
  'audio/x-wav': {
    ext: '.wav',
    mediaType: LiturgicalMediaType.AUDIO,
    maxBytes: MAX_MEDIA_BYTES,
    canonicalMime: 'audio/wav',
  },
  'video/mp4': {
    ext: '.mp4',
    mediaType: LiturgicalMediaType.VIDEO,
    maxBytes: MAX_MEDIA_BYTES,
    canonicalMime: 'video/mp4',
  },
};

export function getAllowedMimeInfo(mime: string): AllowedMimeInfo | null {
  return ALLOWED_MIME_MAP[mime.toLowerCase()] ?? null;
}

export function resolveLibraryFilePath(fileKey: string): string {
  const safeBase = path.basename(fileKey);
  const resolved = path.resolve(LIBRARY_UPLOAD_DIR, safeBase);
  if (!resolved.startsWith(LIBRARY_UPLOAD_DIR + path.sep)) {
    throw new BadRequestError('Invalid library file path');
  }
  return resolved;
}

export async function removeLibraryFileSafe(fileKey: string): Promise<void> {
  try {
    const filePath = resolveLibraryFilePath(fileKey);
    await fs.promises.unlink(filePath);
  } catch {
    // Ignore if already removed
  }
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(LIBRARY_UPLOAD_DIR, { recursive: true });
    cb(null, LIBRARY_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const info = getAllowedMimeInfo(file.mimetype);
    const ext = info?.ext ?? '';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_MEDIA_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const info = getAllowedMimeInfo(file.mimetype);
    if (!info) {
      cb(
        new BadRequestError(
          `Unsupported file type "${file.mimetype}". Allowed: PDF, MP3, M4A, WAV, MP4.`,
        ),
      );
      return;
    }
    cb(null, true);
  },
});

export function handleLibraryUpload(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const contentType = req.headers['content-type'] ?? '';
  if (!contentType.includes('multipart/form-data')) {
    next();
    return;
  }

  upload.single('file')(req, res, (err: unknown) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          next(new BadRequestError('File exceeds maximum allowed size (150 MB)'));
          return;
        }
        next(new BadRequestError(err.message));
        return;
      }
      next(err);
      return;
    }

    if (req.file) {
      const info = getAllowedMimeInfo(req.file.mimetype);
      if (info && req.file.size > info.maxBytes) {
        void removeLibraryFileSafe(req.file.filename);
        const maxMb = Math.round(info.maxBytes / (1024 * 1024));
        next(
          new BadRequestError(
            `${info.mediaType} file exceeds maximum allowed size (${maxMb} MB)`,
          ),
        );
        return;
      }
    }

    next();
  });
}

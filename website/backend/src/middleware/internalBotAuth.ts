import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { UnauthorizedError } from '../lib/errors.js';

export interface RequestWithRawBody extends Request {
  rawBody?: string;
}

const MAX_TIMESTAMP_DRIFT_MS = 5 * 60 * 1000;

function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function computeInternalBotSignature(params: {
  timestamp: string;
  method: string;
  originalUrl: string;
  rawBody: string;
  secret: string;
}): string {
  const payload = `${params.timestamp}.${params.method.toUpperCase()}.${params.originalUrl}.${params.rawBody}`;
  return crypto
    .createHmac('sha256', params.secret)
    .update(payload)
    .digest('hex');
}

export function verifyInternalBotAuth(
  req: RequestWithRawBody,
  _res: Response,
  next: NextFunction,
): void {
  try {
    const apiKey = req.header('x-internal-api-key');
    const timestamp = req.header('x-timestamp');
    const signature = req.header('x-signature');

    if (!apiKey || !timestamp || !signature) {
      throw new UnauthorizedError('Missing internal bot authentication headers');
    }

    if (!timingSafeEqualStrings(apiKey, env.BOT_INTERNAL_API_KEY)) {
      throw new UnauthorizedError('Invalid internal bot API key');
    }

    const tsMs = Number(timestamp);
    if (!Number.isFinite(tsMs)) {
      throw new UnauthorizedError('Invalid internal request timestamp');
    }

    if (Math.abs(Date.now() - tsMs) > MAX_TIMESTAMP_DRIFT_MS) {
      throw new UnauthorizedError('Internal bot request timestamp expired');
    }

    const expectedSig = computeInternalBotSignature({
      timestamp,
      method: req.method,
      originalUrl: req.originalUrl,
      rawBody: req.rawBody ?? '',
      secret: env.BOT_HMAC_SECRET,
    });

    if (!timingSafeEqualStrings(signature.toLowerCase(), expectedSig)) {
      throw new UnauthorizedError('Invalid internal bot HMAC signature');
    }

    next();
  } catch (error) {
    next(error);
  }
}

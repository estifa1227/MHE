import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../lib/errors.js';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`,
    },
  });
}

const DB_UNREACHABLE_CODES = new Set(['P1001', 'P1002', 'P1008', 'P1017']);

function isDatabaseConnectivityError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientInitializationError) {
    return true;
  }
  if (
    err instanceof Prisma.PrismaClientKnownRequestError &&
    DB_UNREACHABLE_CODES.has(err.code)
  ) {
    return true;
  }
  if (err instanceof Error) {
    return /can't reach database server|econnrefused|connection terminated|timeout expired/i.test(
      err.message,
    );
  }
  return false;
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({
        error: {
          code: 'CONFLICT',
          message: 'A record with these unique details already exists',
        },
      });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Requested record was not found',
        },
      });
      return;
    }
  }

  const errName = err instanceof Error ? err.name : 'UnknownError';
  const errMessage = err instanceof Error ? err.message : String(err);
  const errStack = err instanceof Error ? err.stack : undefined;
  const dbOffline = isDatabaseConnectivityError(err);

  if (env.NODE_ENV !== 'test') {
    console.error(
      `[API 500] ${req.method} ${req.originalUrl} — ${errName}: ${errMessage}`,
    );
    if (errStack) {
      console.error(errStack);
    }
  }

  const code = dbOffline ? 'DATABASE_UNAVAILABLE' : 'INTERNAL_SERVER_ERROR';
  const publicMessage = dbOffline
    ? env.NODE_ENV === 'production'
      ? 'Database service is temporarily unavailable. Please try again shortly.'
      : `Database connection error: ${errMessage}`
    : env.NODE_ENV === 'production'
      ? 'An unexpected error occurred'
      : errMessage || 'An unexpected error occurred';

  res.status(500).json({
    message: publicMessage,
    error: {
      code,
      message: publicMessage,
    },
  });
}

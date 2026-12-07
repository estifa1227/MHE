import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const skipInTest = (): boolean => env.NODE_ENV === 'test';

export function createAuthRateLimiter(options?: {
  max?: number;
  skip?: () => boolean;
}) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: options?.max ?? (env.NODE_ENV === 'production' ? 20 : 100),
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: options?.skip ?? skipInTest,
    message: {
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many authentication attempts. Please try again later.',
      },
    },
  });
}

export function createRefreshRateLimiter(options?: {
  max?: number;
  skip?: () => boolean;
}) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: options?.max ?? (env.NODE_ENV === 'production' ? 120 : 500),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: options?.skip ?? skipInTest,
    message: {
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many session refresh attempts. Please try again later.',
      },
    },
  });
}

export const authRateLimiter = createAuthRateLimiter();

export const refreshRateLimiter = createRefreshRateLimiter();

export const registerRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many registration attempts. Please try again later.',
    },
  },
});

export const telegramLinkRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many Telegram link requests. Please try again later.',
    },
  },
});

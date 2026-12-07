import { Router, type Response } from 'express';
import {
  ChangePasswordSchema,
  LoginSchema,
  RegisterSchema,
} from '@mahbere/shared';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { UnauthorizedError } from '../lib/errors.js';
import { authenticate, requireApproved } from '../middleware/auth.js';
import {
  authRateLimiter,
  refreshRateLimiter,
  registerRateLimiter,
} from '../middleware/rateLimiters.js';
import { validateRequest } from '../middleware/validate.js';
import {
  changeUserPassword,
  loginUser,
  refreshUserSession,
  registerDeacon,
  revokeRefreshToken,
} from '../services/auth.service.js';
import { listActiveCommitteesForUser } from '../services/committee.service.js';

export const authRouter = Router();

const REFRESH_COOKIE_NAME = 'mahbere_refresh_token';

function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    expires: expiresAt,
    path: '/api/auth',
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth',
  });
}

authRouter.post(
  '/register',
  registerRateLimiter,
  validateRequest({ body: RegisterSchema }),
  async (req, res, next) => {
    try {
      const user = await registerDeacon(req.body, req.ip);
      res.status(201).json({
        message:
          'Registration submitted. An administrator must approve your account before private access is enabled.',
        user,
      });
    } catch (error) {
      next(error);
    }
  },
);

authRouter.post(
  '/login',
  authRateLimiter,
  validateRequest({ body: LoginSchema }),
  async (req, res, next) => {
    try {
      const session = await loginUser(req.body, req.ip);
      setRefreshCookie(
        res,
        session.refreshToken,
        session.refreshTokenExpiresAt,
      );
      res.status(200).json({
        accessToken: session.accessToken,
        user: session.user,
      });
    } catch (error) {
      next(error);
    }
  },
);

authRouter.post('/refresh', refreshRateLimiter, async (req, res, next) => {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!rawToken) {
      throw new UnauthorizedError('Missing refresh token cookie');
    }

    const session = await refreshUserSession(rawToken);
    setRefreshCookie(res, session.refreshToken, session.refreshTokenExpiresAt);
    res.status(200).json({
      accessToken: session.accessToken,
      user: session.user,
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await revokeRefreshToken(rawToken);
    clearRefreshCookie(res);
    res.status(200).json({ message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
});

authRouter.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.authUser!.id },
      select: {
        id: true,
        email: true,
        fullName: true,
        fullNameAm: true,
        title: true,
        titleAm: true,
        phone: true,
        role: true,
        status: true,
        telegramNotificationsEnabled: true,
        isPublicProfileVisible: true,
        publicTitle: true,
        publicTitleAm: true,
        publicBio: true,
        publicBioAm: true,
        publicAchievements: true,
        publicAchievementsAm: true,
        serviceStartYear: true,
        approvedAt: true,
        createdAt: true,
        telegramLink: {
          select: {
            isActive: true,
            linkedAt: true,
          },
        },
      },
    });
    const activeCommittees = user
      ? await listActiveCommitteesForUser(user.id)
      : [];
    res.status(200).json({
      user: user ? { ...user, activeCommittees } : null,
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post(
  '/change-password',
  authenticate,
  requireApproved,
  validateRequest({ body: ChangePasswordSchema }),
  async (req, res, next) => {
    try {
      await changeUserPassword(
        req.authUser!.id,
        req.body.currentPassword,
        req.body.newPassword,
        req.ip,
      );
      clearRefreshCookie(res);
      res.status(200).json({ message: 'Password updated successfully' });
    } catch (error) {
      next(error);
    }
  },
);

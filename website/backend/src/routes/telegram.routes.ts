import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import {
  authenticate,
  requireApproved,
  requireRole,
} from '../middleware/auth.js';
import { telegramLinkRateLimiter } from '../middleware/rateLimiters.js';
import { recordAuditLog } from '../services/audit.service.js';
import { generateTelegramLinkCode } from '../services/telegram.service.js';

export const telegramRouter = Router();

telegramRouter.use(authenticate, requireApproved);

telegramRouter.post(
  '/link-code',
  telegramLinkRateLimiter,
  async (req, res, next) => {
    try {
      const result = await generateTelegramLinkCode(req.authUser!.id, req.ip);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },
);

telegramRouter.delete('/link', async (req, res, next) => {
  try {
    const userId = req.authUser!.id;
    await prisma.$transaction(async (tx) => {
      await tx.telegramLink.deleteMany({
        where: { userId },
      });

      await recordAuditLog(
        {
          actorId: userId,
          action: 'TELEGRAM_ACCOUNT_UNLINKED',
          targetEntity: 'User',
          targetId: userId,
          ipAddress: req.ip,
        },
        tx,
      );
    });
    res.status(200).json({ unlinked: true });
  } catch (error) {
    next(error);
  }
});

telegramRouter.get(
  '/notifications',
  requireRole('ADMIN'),
  async (_req, res, next) => {
    try {
      const logs = await prisma.notificationLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 150,
        include: {
          user: {
            select: { id: true, fullName: true, fullNameAm: true, email: true },
          },
          zikrTera: {
            select: {
              id: true,
              ethiopianYear: true,
              ethiopianMonth: true,
              scheduledEthiopianDay: true,
            },
          },
        },
      });
      res.status(200).json({ logs });
    } catch (error) {
      next(error);
    }
  },
);

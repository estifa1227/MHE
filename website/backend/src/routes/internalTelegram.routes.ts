import { Router } from 'express';
import {
  AccountStatus,
  NotificationDeliveryStatus,
  ZikrTeraStatus,
} from '@prisma/client';
import { z } from 'zod';
import {
  BotLinkAccountSchema,
  BotNotificationReportSchema,
} from '@mahbere/shared';
import { prisma } from '../lib/prisma.js';
import { verifyInternalBotAuth } from '../middleware/internalBotAuth.js';
import { telegramLinkRateLimiter } from '../middleware/rateLimiters.js';
import { validateRequest } from '../middleware/validate.js';
import {
  getPendingTelegramDispatches,
  verifyAndLinkTelegramAccount,
} from '../services/telegram.service.js';
import { formatZikrTeraResponse } from '../services/zikrTera.service.js';

export const internalTelegramRouter = Router();

internalTelegramRouter.use(verifyInternalBotAuth);

internalTelegramRouter.post(
  '/link',
  telegramLinkRateLimiter,
  validateRequest({ body: BotLinkAccountSchema }),
  async (req, res, next) => {
    try {
      const result = await verifyAndLinkTelegramAccount(req.body);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
);

internalTelegramRouter.get(
  '/me/:telegramUserId',
  validateRequest({
    params: z.object({
      telegramUserId: z.string().trim().regex(/^\d+$/),
    }),
  }),
  async (req, res, next) => {
    try {
      const telegramUserId = String(req.params.telegramUserId);
      const link = await prisma.telegramLink.findUnique({
        where: { telegramUserId },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              fullNameAm: true,
              title: true,
              titleAm: true,
              role: true,
              status: true,
              telegramNotificationsEnabled: true,
            },
          },
        },
      });

      if (!link || !link.isActive) {
        res.status(200).json({ linked: false, authorized: false, user: null });
        return;
      }

      const authorized = link.user.status === AccountStatus.APPROVED;
      res.status(200).json({
        linked: true,
        authorized,
        user: link.user,
      });
    } catch (error) {
      next(error);
    }
  },
);

internalTelegramRouter.get(
  '/zikr-tera/upcoming/:telegramUserId',
  validateRequest({
    params: z.object({
      telegramUserId: z.string().trim().regex(/^\d+$/),
    }),
  }),
  async (req, res, next) => {
    try {
      const telegramUserId = String(req.params.telegramUserId);
      const link = await prisma.telegramLink.findUnique({
        where: { telegramUserId },
        include: {
          user: { select: { id: true, status: true } },
        },
      });

      if (!link || !link.isActive) {
        res.status(200).json({ authorized: false, reason: 'UNLINKED', upcoming: null });
        return;
      }

      if (link.user.status !== AccountStatus.APPROVED) {
        res.status(200).json({
          authorized: false,
          reason: link.user.status,
          upcoming: null,
        });
        return;
      }

      const todayUtc = new Date(
        `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`,
      );
      const event = await prisma.zikrTeraEvent.findFirst({
        where: {
          status: ZikrTeraStatus.CONFIRMED,
          scheduledGregorianDate: { gte: todayUtc },
        },
        orderBy: { scheduledGregorianDate: 'asc' },
        include: {
          assignments: {
            orderBy: { slotNumber: 'asc' },
            include: {
              deacon: {
                select: {
                  id: true,
                  fullName: true,
                  fullNameAm: true,
                  title: true,
                  titleAm: true,
                  role: true,
                },
              },
            },
          },
        },
      });

      if (!event) {
        res.status(200).json({ authorized: true, upcoming: null });
        return;
      }

      const isAssigned = event.assignments.some(
        (a) => a.deaconId === link.user.id,
      );
      res.status(200).json({
        authorized: true,
        upcoming: {
          ...formatZikrTeraResponse(event),
          isCurrentUserAssigned: isAssigned,
          coServants: isAssigned
            ? event.assignments
                .filter((a) => a.deaconId !== link.user.id)
                .map((a) => a.deacon)
            : [],
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

internalTelegramRouter.get('/dispatches', async (_req, res, next) => {
  try {
    const dispatches = await getPendingTelegramDispatches();
    res.status(200).json({ dispatches });
  } catch (error) {
    next(error);
  }
});

internalTelegramRouter.post(
  '/dispatches/report',
  validateRequest({ body: BotNotificationReportSchema }),
  async (req, res, next) => {
    try {
      const { reports } = req.body as {
        reports: Array<{
          userId: string;
          zikrTeraId?: string | null;
          type:
            | 'ZIKR_TERA_ASSIGNMENT'
            | 'ZIKR_TERA_REMINDER'
            | 'ZIKR_TERA_ANNOUNCEMENT'
            | 'PRIVATE_ANNOUNCEMENT'
            | 'SYSTEM';
          status: NotificationDeliveryStatus;
          messagePreview?: string;
          errorReason?: string | null;
        }>;
      };

      await prisma.notificationLog.createMany({
        data: reports.map((r) => ({
          userId: r.userId,
          zikrTeraId: r.zikrTeraId ?? null,
          type: r.type,
          status: r.status,
          messagePreview: r.messagePreview ?? null,
          errorReason: r.errorReason ?? null,
          sentAt: r.status === 'SENT' ? new Date() : null,
        })),
      });

      res.status(201).json({ recorded: reports.length });
    } catch (error) {
      next(error);
    }
  },
);

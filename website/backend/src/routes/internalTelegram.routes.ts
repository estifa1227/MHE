import { Router } from 'express';
import { z } from 'zod';
import {
  BotLinkAccountSchema,
  BotNotificationReportSchema,
} from '@mahbere/shared';
import { verifyInternalBotAuth } from '../middleware/internalBotAuth.js';
import { telegramLinkRateLimiter } from '../middleware/rateLimiters.js';
import { validateRequest } from '../middleware/validate.js';
import {
  getPendingTelegramDispatches,
  getTelegramBotMemberStatus,
  getUpcomingZikrTeraForTelegramUser,
  recordTelegramDispatchReports,
  verifyAndLinkTelegramAccount,
  type DispatchReportInput,
} from '../services/telegram.service.js';
import {
  TelegramWebhookUpdateSchema,
  processTelegramWebhookUpdate,
} from '../services/telegramWebhook.service.js';

export const internalTelegramRouter = Router();

internalTelegramRouter.use(verifyInternalBotAuth);

internalTelegramRouter.post(
  '/webhook',
  validateRequest({ body: TelegramWebhookUpdateSchema }),
  async (req, res, next) => {
    try {
      const result = await processTelegramWebhookUpdate(req.body);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
);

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
      const status = await getTelegramBotMemberStatus(telegramUserId);
      res.status(200).json(status);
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
      const upcoming = await getUpcomingZikrTeraForTelegramUser(telegramUserId);
      res.status(200).json(upcoming);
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
        reports: DispatchReportInput[];
      };

      const recorded = await recordTelegramDispatchReports(reports);
      res.status(201).json({ recorded });
    } catch (error) {
      next(error);
    }
  },
);

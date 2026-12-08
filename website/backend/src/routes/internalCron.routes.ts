import { Router } from 'express';
import { verifyInternalBotAuth } from '../middleware/internalBotAuth.js';
import {
  executeMewachoOverdueCronJob,
  executeTelegramDispatchCronJob,
  executeZikrRemindersCronJob,
} from '../services/cronJob.service.js';

export const internalCronRouter = Router();

internalCronRouter.use(verifyInternalBotAuth);

function resolveTriggerHolder(headerVal: string | undefined): string {
  const cleaned = headerVal?.trim();
  return cleaned && cleaned.length <= 64 ? cleaned : 'cloudflare-cron';
}

internalCronRouter.post('/telegram-dispatch', async (req, res, next) => {
  try {
    const result = await executeTelegramDispatchCronJob(
      resolveTriggerHolder(req.header('x-cron-source')),
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

internalCronRouter.post('/zikr-reminders', async (req, res, next) => {
  try {
    const result = await executeZikrRemindersCronJob(
      resolveTriggerHolder(req.header('x-cron-source')),
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

internalCronRouter.post('/mewacho-overdue', async (req, res, next) => {
  try {
    const result = await executeMewachoOverdueCronJob(
      resolveTriggerHolder(req.header('x-cron-source')),
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

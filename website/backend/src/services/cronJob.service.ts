import crypto from 'node:crypto';
import {
  NotificationDeliveryStatus,
  NotificationType,
  type Prisma,
} from '@prisma/client';
import {
  runDispatchCycle,
  type PendingDispatchItem,
  type TelegramDispatchClient,
} from '@mahbere/telegram-bot';
import { prisma } from '../lib/prisma.js';
import { checkOverdueMewachoPayments } from './mewachoOverdue.service.js';
import { runScheduledZikrTeraReminderJob } from './notification.service.js';
import {
  getPendingTelegramDispatches,
  recordTelegramDispatchReports,
} from './telegram.service.js';
import { getConfiguredTelegramBot } from './telegramWebhook.service.js';

export type ScheduledJobName =
  | 'telegram-dispatch'
  | 'zikr-reminders'
  | 'mewacho-overdue';

export interface CronLockValue {
  lockId: string | null;
  holder: string | null;
  acquiredAt: string;
  expiresAt: string;
  expiresAtMs: number;
}

export const JOB_LOCK_TTL_MS: Record<ScheduledJobName, number> = {
  'telegram-dispatch': 120_000,
  'zikr-reminders': 300_000,
  'mewacho-overdue': 300_000,
};

function getLockKey(jobName: ScheduledJobName): string {
  return `cron_lock:${jobName}`;
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

export async function acquireDistributedJobLock(params: {
  jobName: ScheduledJobName;
  ttlMs: number;
  holder: string;
  nowMs?: number;
}): Promise<
  | { acquired: true; lockId: string }
  | { acquired: false; reason: 'LOCKED'; holder?: string | null; expiresAt?: string }
> {
  const key = getLockKey(params.jobName);
  const now = params.nowMs ?? Date.now();
  const lockId = crypto.randomUUID();
  const expiresAtMs = now + params.ttlMs;
  const lockValue: CronLockValue = {
    lockId,
    holder: params.holder,
    acquiredAt: new Date(now).toISOString(),
    expiresAt: new Date(expiresAtMs).toISOString(),
    expiresAtMs,
  };

  const existing = await prisma.systemSetting.findUnique({ where: { key } });

  if (!existing) {
    try {
      await prisma.systemSetting.create({
        data: {
          key,
          value: lockValue as unknown as Prisma.InputJsonValue,
          description: `Distributed execution lock for scheduled job ${params.jobName}`,
        },
      });
      return { acquired: true, lockId };
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        return { acquired: false, reason: 'LOCKED' };
      }
      throw error;
    }
  }

  const currentVal = existing.value as Partial<CronLockValue> | null | undefined;
  const existingExpiresAtMs =
    typeof currentVal?.expiresAtMs === 'number' ? currentVal.expiresAtMs : 0;

  if (existingExpiresAtMs > now && currentVal?.lockId) {
    return {
      acquired: false,
      reason: 'LOCKED',
      holder: currentVal.holder ?? null,
      expiresAt: currentVal.expiresAt,
    };
  }

  // Atomic compare-and-swap on updatedAt so only one concurrent worker takes over an expired/released lock.
  const updated = await prisma.systemSetting.updateMany({
    where: {
      key,
      updatedAt: existing.updatedAt,
    },
    data: {
      value: lockValue as unknown as Prisma.InputJsonValue,
    },
  });

  if (updated.count === 0) {
    return { acquired: false, reason: 'LOCKED' };
  }

  return { acquired: true, lockId };
}

export async function releaseDistributedJobLock(
  jobName: ScheduledJobName,
  lockId: string,
): Promise<void> {
  const key = getLockKey(jobName);
  try {
    const current = await prisma.systemSetting.findUnique({ where: { key } });
    const currentVal = current?.value as Partial<CronLockValue> | null | undefined;
    if (!current || currentVal?.lockId !== lockId) {
      return;
    }

    const releasedValue: CronLockValue = {
      lockId: null,
      holder: null,
      acquiredAt: currentVal.acquiredAt ?? new Date(0).toISOString(),
      expiresAt: new Date(0).toISOString(),
      expiresAtMs: 0,
    };

    await prisma.systemSetting.updateMany({
      where: {
        key,
        updatedAt: current.updatedAt,
      },
      data: {
        value: releasedValue as unknown as Prisma.InputJsonValue,
      },
    });
  } catch (error) {
    console.warn(`Failed to release distributed lock for ${jobName}:`, error);
  }
}

export async function runWithDistributedJobLock<T extends Record<string, unknown>>(
  jobName: ScheduledJobName,
  holder: string,
  fn: () => Promise<T>,
): Promise<
  | ({ ok: true; skipped: false; job: ScheduledJobName; lockId: string } & T)
  | {
      ok: true;
      skipped: true;
      reason: 'LOCKED';
      job: ScheduledJobName;
      holder?: string | null;
      expiresAt?: string;
    }
> {
  const lock = await acquireDistributedJobLock({
    jobName,
    ttlMs: JOB_LOCK_TTL_MS[jobName],
    holder,
  });

  if (!lock.acquired) {
    return {
      ok: true,
      skipped: true,
      reason: 'LOCKED',
      job: jobName,
      holder: lock.holder,
      expiresAt: lock.expiresAt,
    };
  }

  try {
    const result = await fn();
    return {
      ok: true,
      skipped: false,
      job: jobName,
      lockId: lock.lockId,
      ...result,
    };
  } finally {
    await releaseDistributedJobLock(jobName, lock.lockId);
  }
}

export const inProcessTelegramDispatchClient: TelegramDispatchClient = {
  async getPendingDispatches() {
    const rawDispatches = await getPendingTelegramDispatches();
    const dispatches = rawDispatches.filter(
      (item) => item.type !== NotificationType.PRIVATE_ANNOUNCEMENT,
    ) as unknown as PendingDispatchItem[];
    return { dispatches };
  },
  async reportDispatches(reports) {
    await recordTelegramDispatchReports(
      reports.map((r) => ({
        userId: r.userId,
        zikrTeraId: r.zikrTeraId ?? null,
        type: NotificationType[r.type],
        status: NotificationDeliveryStatus[r.status],
        messagePreview: r.messagePreview,
        errorReason: r.errorReason ?? null,
      })),
    );
  },
};

export async function executeTelegramDispatchCronJob(
  holder = 'cloudflare-cron',
) {
  return runWithDistributedJobLock('telegram-dispatch', holder, async () => {
    const bot = await getConfiguredTelegramBot();
    const processed = await runDispatchCycle(
      bot,
      inProcessTelegramDispatchClient,
    );
    return { processed };
  });
}

export async function executeZikrRemindersCronJob(
  holder = 'cloudflare-cron',
) {
  return runWithDistributedJobLock('zikr-reminders', holder, async () => {
    return runScheduledZikrTeraReminderJob();
  });
}

export async function executeMewachoOverdueCronJob(
  holder = 'cloudflare-cron',
) {
  return runWithDistributedJobLock('mewacho-overdue', holder, async () => {
    return checkOverdueMewachoPayments();
  });
}

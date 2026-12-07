import { MAHBERE_BRANDING } from '@mahbere/shared';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { prisma } from './lib/prisma.js';
import { runScheduledZikrTeraReminderJob } from './services/notification.service.js';
import { checkOverdueMewachoPayments } from './services/mewachoOverdue.service.js';

const app = createApp();
const REMINDER_JOB_INTERVAL_MS = 15 * 60 * 1000;
let isRunningJobs = false;
let isShuttingDown = false;

async function runScheduledNotificationJobs(): Promise<void> {
  if (isRunningJobs || isShuttingDown) return;
  isRunningJobs = true;
  try {
    await Promise.all([
      runScheduledZikrTeraReminderJob().catch((err) => {
        console.error('Zikr Tera reminder job failed:', err);
      }),
      checkOverdueMewachoPayments().catch((err) => {
        console.error('Mewacho overdue check job failed:', err);
      }),
    ]);
  } finally {
    isRunningJobs = false;
  }
}

let reminderTimer: NodeJS.Timeout | null = null;

const server = app.listen(env.PORT, env.HOST, () => {
  console.log(
    `${MAHBERE_BRANDING.fullNameEn} API listening on http://${env.HOST}:${env.PORT} (${env.NODE_ENV})`,
  );
  if (env.ENABLE_IN_PROCESS_SCHEDULER) {
    void runScheduledNotificationJobs();
    reminderTimer = setInterval(() => {
      void runScheduledNotificationJobs();
    }, REMINDER_JOB_INTERVAL_MS);
  }
});

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`Received ${signal}. Shutting down gracefully...`);
  if (reminderTimer) {
    clearInterval(reminderTimer);
    reminderTimer = null;
  }

  const forceExitTimer = setTimeout(() => {
    console.error('Graceful shutdown timed out; forcing exit.');
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  server.close(async (closeErr) => {
    try {
      if (closeErr) {
        console.error('Error closing HTTP server:', closeErr);
      }
      await prisma.$disconnect();
    } catch (disconnectErr) {
      console.error('Error disconnecting Prisma:', disconnectErr);
    } finally {
      clearTimeout(forceExitTimer);
      process.exit(closeErr ? 1 : 0);
    }
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

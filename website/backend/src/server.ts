import { MAHBERE_BRANDING } from '@mahbere/shared';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { prisma } from './lib/prisma.js';
import { runScheduledZikrTeraReminderJob } from './services/notification.service.js';
import { checkOverdueMewachoPayments } from './services/mewachoOverdue.service.js';

const app = createApp();
const REMINDER_JOB_INTERVAL_MS = 15 * 60 * 1000;

async function runScheduledNotificationJobs(): Promise<void> {
  await Promise.all([
    runScheduledZikrTeraReminderJob().catch((err) => {
      console.error('Zikr Tera reminder job failed:', err);
    }),
    checkOverdueMewachoPayments().catch((err) => {
      console.error('Mewacho overdue check job failed:', err);
    }),
  ]);
}

const server = app.listen(env.PORT, () => {
  console.log(
    `${MAHBERE_BRANDING.fullNameEn} API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`,
  );
  void runScheduledNotificationJobs();
});

const reminderTimer = setInterval(() => {
  void runScheduledNotificationJobs();
}, REMINDER_JOB_INTERVAL_MS);

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  clearInterval(reminderTimer);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

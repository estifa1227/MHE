import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { healthRouter } from './routes/health.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { publicRouter } from './routes/public.routes.js';
import { deaconRouter } from './routes/deacon.routes.js';
import { adminRouter } from './routes/admin.routes.js';
import { zikrTeraRouter } from './routes/zikrTera.routes.js';
import { attendanceRouter } from './routes/attendance.routes.js';
import { announcementsRouter } from './routes/announcements.routes.js';
import { telegramRouter } from './routes/telegram.routes.js';
import { internalTelegramRouter } from './routes/internalTelegram.routes.js';
import { internalCronRouter } from './routes/internalCron.routes.js';
import { mewachoRouter } from './routes/mewacho.routes.js';
import { adminFinanceRouter } from './routes/adminFinance.routes.js';
import { notificationsRouter } from './routes/notifications.routes.js';
import type { RequestWithRawBody } from './middleware/internalBotAuth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  const allowedOrigins = env.FRONTEND_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin:
        allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );

  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as RequestWithRawBody).rawBody = buf.toString('utf8');
      },
    }),
  );
  app.use(cookieParser());

  app.use('/health', healthRouter);
  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/public', publicRouter);
  app.use('/api/deacon', deaconRouter);
  app.use('/api/admin/finance', adminFinanceRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/zikr-tera', zikrTeraRouter);
  app.use('/api/attendance', attendanceRouter);
  app.use('/api/announcements', announcementsRouter);
  app.use('/api/telegram', telegramRouter);
  app.use('/api/internal/telegram', internalTelegramRouter);
  app.use('/api/internal/cron', internalCronRouter);
  app.use('/api/mewacho', mewachoRouter);
  app.use('/api/notifications', notificationsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

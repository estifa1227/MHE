import { Router } from 'express';
import { UuidParamSchema } from '@mahbere/shared';
import { prisma } from '../lib/prisma.js';
import { NotFoundError } from '../lib/errors.js';
import { authenticate, requireApproved } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

export const notificationsRouter = Router();

notificationsRouter.use(authenticate, requireApproved);

notificationsRouter.get('/', async (req, res, next) => {
  try {
    const userId = req.authUser!.id;
    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: [{ isRead: 'asc' }, { createdAt: 'desc' }],
        take: 50,
      }),
      prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);

    res.status(200).json({ notifications, unreadCount });
  } catch (error) {
    next(error);
  }
});

notificationsRouter.patch(
  '/:id/read',
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const userId = req.authUser!.id;

      const existing = await prisma.notification.findFirst({
        where: { id, userId },
      });
      if (!existing) {
        throw new NotFoundError('Notification not found');
      }

      const notification = await prisma.notification.update({
        where: { id },
        data: { isRead: true, readAt: existing.readAt ?? new Date() },
      });

      res.status(200).json({ notification });
    } catch (error) {
      next(error);
    }
  },
);

notificationsRouter.post('/read-all', async (req, res, next) => {
  try {
    const userId = req.authUser!.id;
    const result = await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    res.status(200).json({ markedCount: result.count });
  } catch (error) {
    next(error);
  }
});

import { Router } from 'express';
import {
  PrivateAnnouncementCreateSchema,
  PrivateAnnouncementUpdateSchema,
  UuidParamSchema,
} from '@mahbere/shared';
import { prisma } from '../lib/prisma.js';
import { NotFoundError } from '../lib/errors.js';
import {
  authenticate,
  requireApproved,
  requireRole,
} from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { recordAuditLog } from '../services/audit.service.js';

export const announcementsRouter = Router();

announcementsRouter.use(authenticate, requireApproved);

announcementsRouter.get('/', async (req, res, next) => {
  try {
    const includeInactive = req.authUser!.role === 'ADMIN';
    const announcements = await prisma.privateAnnouncement.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: { createdAt: 'desc' },
      include: {
        author: { select: { id: true, fullName: true, fullNameAm: true } },
      },
    });
    res.status(200).json({ announcements });
  } catch (error) {
    next(error);
  }
});

announcementsRouter.post(
  '/',
  requireRole('ADMIN'),
  validateRequest({ body: PrivateAnnouncementCreateSchema }),
  async (req, res, next) => {
    try {
      const actorId = req.authUser!.id;
      const announcement = await prisma.$transaction(async (tx) => {
        const created = await tx.privateAnnouncement.create({
          data: {
            ...req.body,
            authorId: actorId,
          },
        });
        await recordAuditLog(
          {
            actorId,
            action: 'PRIVATE_ANNOUNCEMENT_CREATED',
            targetEntity: 'PrivateAnnouncement',
            targetId: created.id,
            ipAddress: req.ip,
          },
          tx,
        );
        return created;
      });
      res.status(201).json({ announcement });
    } catch (error) {
      next(error);
    }
  },
);

announcementsRouter.patch(
  '/:id',
  requireRole('ADMIN'),
  validateRequest({
    params: UuidParamSchema,
    body: PrivateAnnouncementUpdateSchema,
  }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const actorId = req.authUser!.id;
      const existing = await prisma.privateAnnouncement.findUnique({
        where: { id },
      });
      if (!existing) {
        throw new NotFoundError('Private announcement not found');
      }

      const announcement = await prisma.$transaction(async (tx) => {
        const updated = await tx.privateAnnouncement.update({
          where: { id },
          data: req.body,
        });
        await recordAuditLog(
          {
            actorId,
            action: 'PRIVATE_ANNOUNCEMENT_UPDATED',
            targetEntity: 'PrivateAnnouncement',
            targetId: id,
            metadata: { updatedFields: Object.keys(req.body) },
            ipAddress: req.ip,
          },
          tx,
        );
        return updated;
      });
      res.status(200).json({ announcement });
    } catch (error) {
      next(error);
    }
  },
);

announcementsRouter.delete(
  '/:id',
  requireRole('ADMIN'),
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const actorId = req.authUser!.id;
      const existing = await prisma.privateAnnouncement.findUnique({
        where: { id },
      });
      if (!existing) {
        throw new NotFoundError('Private announcement not found');
      }

      await prisma.$transaction(async (tx) => {
        await tx.privateAnnouncement.delete({ where: { id } });
        await recordAuditLog(
          {
            actorId,
            action: 'PRIVATE_ANNOUNCEMENT_DELETED',
            targetEntity: 'PrivateAnnouncement',
            targetId: id,
            ipAddress: req.ip,
          },
          tx,
        );
      });
      res.status(200).json({ deleted: true });
    } catch (error) {
      next(error);
    }
  },
);

import { Router } from 'express';
import { ZikrTeraStatus } from '@prisma/client';
import {
  UuidParamSchema,
  ZikrTeraAssignmentSchema,
  ZikrTeraCreateSchema,
  ZikrTeraStatusUpdateSchema,
} from '@mahbere/shared';
import { prisma } from '../lib/prisma.js';
import { BadRequestError, NotFoundError } from '../lib/errors.js';
import {
  authenticate,
  requireApproved,
  requireRole,
} from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { recordAuditLog } from '../services/audit.service.js';
import {
  ASSIGNED_DEACON_SELECT,
  assignDeaconsToZikrTera,
  createZikrTeraEvent,
  formatZikrTeraResponse,
  listZikrTeraEventsForUser,
} from '../services/zikrTera.service.js';
import { createZikrTeraConfirmationNotifications } from '../services/notification.service.js';
import { recordSkippedUnlinkedForZikrTera } from '../services/telegram.service.js';

export const zikrTeraRouter = Router();

// Strictly private: all Zikr Tera routes require authentication & APPROVED status
zikrTeraRouter.use(authenticate, requireApproved);

zikrTeraRouter.get('/upcoming', async (req, res, next) => {
  try {
    const todayUtc = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
    const isAdminOrOfficer =
      req.authUser!.role === 'ADMIN' ||
      req.authUser!.role === 'ATTENDANCE_OFFICER';

    const event = await prisma.zikrTeraEvent.findFirst({
      where: {
        scheduledGregorianDate: { gte: todayUtc },
        status: isAdminOrOfficer
          ? { in: [ZikrTeraStatus.DRAFT, ZikrTeraStatus.CONFIRMED] }
          : ZikrTeraStatus.CONFIRMED,
      },
      orderBy: { scheduledGregorianDate: 'asc' },
      include: {
        assignments: {
          orderBy: { slotNumber: 'asc' },
          include: {
            deacon: {
              select: ASSIGNED_DEACON_SELECT,
            },
          },
        },
      },
    });

    if (!event) {
      res.status(200).json({ upcoming: null });
      return;
    }

    const userId = req.authUser!.id;
    const isCurrentUserAssigned = event.assignments.some(
      (a) => a.deaconId === userId,
    );
    const coServants = isCurrentUserAssigned
      ? event.assignments
          .filter((a) => a.deaconId !== userId)
          .map((a) => a.deacon)
      : [];

    res.status(200).json({
      upcoming: {
        ...formatZikrTeraResponse(event),
        isCurrentUserAssigned,
        coServants,
      },
    });
  } catch (error) {
    next(error);
  }
});

zikrTeraRouter.get('/', async (req, res, next) => {
  try {
    const events = await listZikrTeraEventsForUser(
      req.authUser!.id,
      req.authUser!.role,
    );

    res.status(200).json({ events });
  } catch (error) {
    next(error);
  }
});

zikrTeraRouter.post(
  '/',
  requireRole('ADMIN'),
  validateRequest({ body: ZikrTeraCreateSchema }),
  async (req, res, next) => {
    try {
      const event = await createZikrTeraEvent(
        req.body,
        req.authUser!.id,
        req.ip,
      );
      res.status(201).json({ event });
    } catch (error) {
      next(error);
    }
  },
);

zikrTeraRouter.put(
  '/:id/assignments',
  requireRole('ADMIN'),
  validateRequest({
    params: UuidParamSchema,
    body: ZikrTeraAssignmentSchema,
  }),
  async (req, res, next) => {
    try {
      const event = await assignDeaconsToZikrTera(
        String(req.params.id),
        req.body,
        req.authUser!.id,
        req.ip,
      );
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  },
);

zikrTeraRouter.patch(
  '/:id/status',
  requireRole('ADMIN'),
  validateRequest({
    params: UuidParamSchema,
    body: ZikrTeraStatusUpdateSchema,
  }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const actorId = req.authUser!.id;
      const { status, notes } = req.body as {
        status: ZikrTeraStatus;
        notes?: string | null;
      };

      const existing = await prisma.zikrTeraEvent.findUnique({
        where: { id },
        include: { assignments: true },
      });

      if (!existing) {
        throw new NotFoundError('Zikr Tera gathering not found');
      }

      if (
        status === ZikrTeraStatus.CONFIRMED &&
        existing.assignments.length !== 3
      ) {
        throw new BadRequestError(
          'Cannot confirm Zikr Tera without exactly 3 assigned approved deacons',
        );
      }

      const updated = await prisma.$transaction(async (tx) => {
        const event = await tx.zikrTeraEvent.update({
          where: { id },
          data: {
            status,
            ...(notes !== undefined ? { notes } : {}),
            ...(status === ZikrTeraStatus.CONFIRMED && !existing.confirmedAt
              ? { confirmedAt: new Date() }
              : {}),
          },
          include: {
            assignments: {
              orderBy: { slotNumber: 'asc' },
              include: {
                deacon: {
                  select: ASSIGNED_DEACON_SELECT,
                },
              },
            },
          },
        });

        await recordAuditLog(
          {
            actorId,
            action: 'ZIKR_TERA_STATUS_UPDATED',
            targetEntity: 'ZikrTeraEvent',
            targetId: id,
            metadata: {
              previousStatus: existing.status,
              newStatus: status,
            },
            ipAddress: req.ip,
          },
          tx,
        );

        return event;
      });

      if (status === ZikrTeraStatus.CONFIRMED) {
        await Promise.all([
          createZikrTeraConfirmationNotifications(updated),
          recordSkippedUnlinkedForZikrTera(id),
        ]);
      }

      res.status(200).json({ event: formatZikrTeraResponse(updated) });
    } catch (error) {
      next(error);
    }
  },
);

zikrTeraRouter.get(
  '/:id/history',
  requireRole('ADMIN'),
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const [event, auditLogs] = await Promise.all([
        prisma.zikrTeraEvent.findUnique({
          where: { id },
          include: {
            assignments: {
              orderBy: { slotNumber: 'asc' },
              include: {
                deacon: {
                  select: { id: true, fullName: true, fullNameAm: true },
                },
                assignedBy: {
                  select: { id: true, fullName: true },
                },
              },
            },
          },
        }),
        prisma.auditLog.findMany({
          where: { targetEntity: 'ZikrTeraEvent', targetId: id },
          orderBy: { createdAt: 'desc' },
          include: {
            actor: { select: { id: true, fullName: true, email: true } },
          },
        }),
      ]);

      if (!event) {
        throw new NotFoundError('Zikr Tera gathering not found');
      }

      res.status(200).json({
        event: formatZikrTeraResponse(event),
        auditLogs,
      });
    } catch (error) {
      next(error);
    }
  },
);

zikrTeraRouter.delete(
  '/:id',
  requireRole('ADMIN'),
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const actorId = req.authUser!.id;
      const existing = await prisma.zikrTeraEvent.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundError('Zikr Tera gathering not found');
      }

      await prisma.$transaction(async (tx) => {
        await tx.zikrTeraEvent.delete({ where: { id } });
        await recordAuditLog(
          {
            actorId,
            action: 'ZIKR_TERA_DELETED',
            targetEntity: 'ZikrTeraEvent',
            targetId: id,
            metadata: {
              ethiopianYear: existing.ethiopianYear,
              ethiopianMonth: existing.ethiopianMonth,
            },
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

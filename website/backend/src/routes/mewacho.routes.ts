import { Router } from 'express';
import {
  AccountStatus,
  MewachoPaymentMethod,
  MewachoStatus,
} from '@prisma/client';
import { z } from 'zod';
import {
  ETHIOPIAN_MONTHS,
  EthiopianMonthSchema,
  EthiopianYearSchema,
  MewachoStatusSchema,
  MewachoUpdateSchema,
  MewachoUpsertSchema,
  UuidParamSchema,
  etbToSantim,
  isMewachoPendingStatus,
  isMewachoVerifiedStatus,
  santimToEtb,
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

export const mewachoRouter = Router();

mewachoRouter.use(authenticate, requireApproved);

function formatMewachoRow<
  T extends {
    ethiopianMonth: number;
    amount: unknown;
    amountInSantim?: number | null;
    paymentMethod?: MewachoPaymentMethod;
    transactionRef?: string | null;
    paidAt: Date | null;
  },
>(row: T) {
  const monthMeta = ETHIOPIAN_MONTHS.find((m) => m.month === row.ethiopianMonth);
  const amountInSantim =
    typeof row.amountInSantim === 'number' && row.amountInSantim > 0
      ? row.amountInSantim
      : etbToSantim(Number(row.amount));
  const amountEtb = santimToEtb(amountInSantim);
  return {
    ...row,
    amountInSantim,
    amountEtb,
    amount: amountEtb,
    paymentMethod: row.paymentMethod ?? MewachoPaymentMethod.CASH,
    transactionRef: row.transactionRef ?? null,
    ethiopianMonthNameEn: monthMeta?.english ?? '',
    ethiopianMonthNameAm: monthMeta?.amharic ?? '',
    paidAt: row.paidAt ? row.paidAt.toISOString() : null,
  };
}

// Approved deacon views ONLY their own Mewacho monthly contributions
mewachoRouter.get('/my', async (req, res, next) => {
  try {
    const rows = await prisma.mewachoContribution.findMany({
      where: { deaconId: req.authUser!.id },
      orderBy: [{ ethiopianYear: 'desc' }, { ethiopianMonth: 'desc' }],
    });

    const formatted = rows.map(formatMewachoRow);
    const totalVerifiedSantim = formatted
      .filter((r) => isMewachoVerifiedStatus(r.status))
      .reduce((sum, r) => sum + r.amountInSantim, 0);

    res.status(200).json({
      contributions: formatted,
      summary: {
        totalPaidAmount: santimToEtb(totalVerifiedSantim),
        totalVerifiedSantim,
        totalVerifiedEtb: santimToEtb(totalVerifiedSantim),
        currency: formatted[0]?.currency ?? 'ETB',
        paidCount: formatted.filter((r) => isMewachoVerifiedStatus(r.status)).length,
        pendingCount: formatted.filter((r) => isMewachoPendingStatus(r.status)).length,
        overdueCount: formatted.filter((r) => r.status === 'OVERDUE').length,
        exemptCount: formatted.filter((r) => r.status === 'EXEMPT').length,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Admin: list all Mewacho contributions with optional filters
mewachoRouter.get(
  '/',
  requireRole('ADMIN'),
  validateRequest({
    query: z.object({
      ethiopianYear: z.coerce.number().pipe(EthiopianYearSchema).optional(),
      ethiopianMonth: z.coerce.number().pipe(EthiopianMonthSchema).optional(),
      deaconId: z.string().uuid().optional(),
      status: MewachoStatusSchema.optional(),
    }),
  }),
  async (req, res, next) => {
    try {
      const q = req.query as {
        ethiopianYear?: string;
        ethiopianMonth?: string;
        deaconId?: string;
        status?: MewachoStatus;
      };

      const rows = await prisma.mewachoContribution.findMany({
        where: {
          ...(q.ethiopianYear ? { ethiopianYear: Number(q.ethiopianYear) } : {}),
          ...(q.ethiopianMonth
            ? { ethiopianMonth: Number(q.ethiopianMonth) }
            : {}),
          ...(q.deaconId ? { deaconId: q.deaconId } : {}),
          ...(q.status ? { status: q.status } : {}),
        },
        orderBy: [{ ethiopianYear: 'desc' }, { ethiopianMonth: 'desc' }],
        include: {
          deacon: {
            select: {
              id: true,
              fullName: true,
              fullNameAm: true,
              email: true,
            },
          },
        },
      });

      res.status(200).json({
        contributions: rows.map(formatMewachoRow),
      });
    } catch (error) {
      next(error);
    }
  },
);

// Admin: record or upsert monthly Mewacho for a deacon
mewachoRouter.post(
  '/',
  requireRole('ADMIN'),
  validateRequest({ body: MewachoUpsertSchema }),
  async (req, res, next) => {
    try {
      const actorId = req.authUser!.id;
      const body = req.body as {
        deaconId: string;
        ethiopianYear: number;
        ethiopianMonth: number;
        amount: number;
        currency: string;
        status: MewachoStatus;
        paidAt?: string | null;
        receiptNumber?: string | null;
        notes?: string | null;
      };

      const deacon = await prisma.user.findUnique({
        where: { id: body.deaconId },
        select: { id: true, status: true },
      });
      if (!deacon || deacon.status !== AccountStatus.APPROVED) {
        throw new BadRequestError(
          'Mewacho contributions can only be recorded for APPROVED members',
        );
      }

      const paidDate =
        body.paidAt !== undefined
          ? body.paidAt
            ? new Date(body.paidAt)
            : null
          : body.status === MewachoStatus.PAID
            ? new Date()
            : null;

      const saved = await prisma.$transaction(async (tx) => {
        const record = await tx.mewachoContribution.upsert({
          where: {
            deaconId_ethiopianYear_ethiopianMonth: {
              deaconId: body.deaconId,
              ethiopianYear: body.ethiopianYear,
              ethiopianMonth: body.ethiopianMonth,
            },
          },
          create: {
            deaconId: body.deaconId,
            ethiopianYear: body.ethiopianYear,
            ethiopianMonth: body.ethiopianMonth,
            amount: body.amount,
            currency: body.currency,
            status: body.status,
            paidAt: paidDate,
            receiptNumber: body.receiptNumber ?? null,
            notes: body.notes ?? null,
            recordedById: actorId,
          },
          update: {
            amount: body.amount,
            currency: body.currency,
            status: body.status,
            paidAt: paidDate,
            receiptNumber: body.receiptNumber ?? null,
            notes: body.notes ?? null,
            updatedById: actorId,
          },
          include: {
            deacon: {
              select: { id: true, fullName: true, fullNameAm: true, email: true },
            },
          },
        });

        await recordAuditLog(
          {
            actorId,
            action: 'MEWACHO_RECORDED',
            targetEntity: 'MewachoContribution',
            targetId: record.id,
            metadata: {
              deaconId: body.deaconId,
              ethiopianYear: body.ethiopianYear,
              ethiopianMonth: body.ethiopianMonth,
              amount: body.amount,
              status: body.status,
            },
            ipAddress: req.ip,
          },
          tx,
        );

        return record;
      });

      res.status(201).json({ contribution: formatMewachoRow(saved) });
    } catch (error) {
      next(error);
    }
  },
);

// Admin: edit existing Mewacho entry
mewachoRouter.patch(
  '/:id',
  requireRole('ADMIN'),
  validateRequest({
    params: UuidParamSchema,
    body: MewachoUpdateSchema,
  }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const actorId = req.authUser!.id;
      const existing = await prisma.mewachoContribution.findUnique({
        where: { id },
      });
      if (!existing) {
        throw new NotFoundError('Mewacho contribution record not found');
      }

      const updated = await prisma.$transaction(async (tx) => {
        const record = await tx.mewachoContribution.update({
          where: { id },
          data: {
            ...req.body,
            ...(req.body.paidAt !== undefined
              ? { paidAt: req.body.paidAt ? new Date(req.body.paidAt) : null }
              : {}),
            updatedById: actorId,
          },
          include: {
            deacon: {
              select: { id: true, fullName: true, fullNameAm: true, email: true },
            },
          },
        });

        await recordAuditLog(
          {
            actorId,
            action: 'MEWACHO_UPDATED',
            targetEntity: 'MewachoContribution',
            targetId: id,
            metadata: { updatedFields: Object.keys(req.body) },
            ipAddress: req.ip,
          },
          tx,
        );

        return record;
      });

      res.status(200).json({ contribution: formatMewachoRow(updated) });
    } catch (error) {
      next(error);
    }
  },
);

// Admin: delete Mewacho entry
mewachoRouter.delete(
  '/:id',
  requireRole('ADMIN'),
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const actorId = req.authUser!.id;
      const existing = await prisma.mewachoContribution.findUnique({
        where: { id },
      });
      if (!existing) {
        throw new NotFoundError('Mewacho contribution record not found');
      }

      await prisma.$transaction(async (tx) => {
        await tx.mewachoContribution.delete({ where: { id } });
        await recordAuditLog(
          {
            actorId,
            action: 'MEWACHO_DELETED',
            targetEntity: 'MewachoContribution',
            targetId: id,
            metadata: {
              deaconId: existing.deaconId,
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

import fs from 'node:fs';
import { Router } from 'express';
import {
  AccountStatus,
  MewachoPaymentMethod,
  MewachoStatus,
  Role,
} from '@prisma/client';
import {
  AdminFinanceRecordSchema,
  AdminFinanceReportQuerySchema,
  AdminFinanceVerifySchema,
  MewachoSendRemindersSchema,
  MewachoSettingsUpdateSchema,
  MewachoUnpaidQuerySchema,
  UuidParamSchema,
} from '@mahbere/shared';
import { prisma } from '../lib/prisma.js';
import { NotFoundError } from '../lib/errors.js';
import {
  authenticate,
  requireApproved,
  requireFinanceAccess,
} from '../middleware/auth.js';
import {
  resolveReceiptFilePath,
} from '../middleware/receiptUpload.js';
import {
  createPresignedDownloadUrl,
  deleteStoredFileSafe,
  getB2ObjectStream,
  isB2Configured,
  isB2ObjectKey,
} from '../services/storage.service.js';
import { validateRequest } from '../middleware/validate.js';
import { recordAuditLog } from '../services/audit.service.js';
import {
  adminRecordFinanceContribution,
  adminVerifyFinanceContribution,
  buildFinancialReport,
  buildFinancialReportCsv,
  formatMewachoRow,
} from '../services/mewacho.service.js';
import {
  getMewachoSettings,
  getUnpaidMewachoReport,
  sendManualMewachoReminders,
  updateMewachoSettings,
} from '../services/mewachoOverdue.service.js';

export const adminFinanceRouter = Router();

adminFinanceRouter.use(authenticate, requireApproved, requireFinanceAccess);

adminFinanceRouter.get('/members', async (_req, res, next) => {
  try {
    const members = await prisma.user.findMany({
      where: {
        status: AccountStatus.APPROVED,
        role: { in: [Role.DEACON, Role.ATTENDANCE_OFFICER, Role.ADMIN] },
      },
      orderBy: { fullName: 'asc' },
      select: {
        id: true,
        fullName: true,
        fullNameAm: true,
        title: true,
        titleAm: true,
        role: true,
        email: true,
      },
    });
    res.status(200).json({ members });
  } catch (error) {
    next(error);
  }
});

adminFinanceRouter.get(
  '/contributions',
  validateRequest({ query: AdminFinanceReportQuerySchema }),
  async (req, res, next) => {
    try {
      const q = req.query as {
        ethiopianYear?: string;
        ethiopianMonth?: string;
        paymentMethod?: MewachoPaymentMethod;
        status?: MewachoStatus;
        userId?: string;
      };

      const rows = await prisma.mewachoContribution.findMany({
        where: {
          ...(q.ethiopianYear ? { ethiopianYear: Number(q.ethiopianYear) } : {}),
          ...(q.ethiopianMonth
            ? { ethiopianMonth: Number(q.ethiopianMonth) }
            : {}),
          ...(q.paymentMethod ? { paymentMethod: q.paymentMethod } : {}),
          ...(q.status ? { status: q.status } : {}),
          ...(q.userId ? { deaconId: q.userId } : {}),
        },
        orderBy: [
          { ethiopianYear: 'desc' },
          { ethiopianMonth: 'desc' },
          { createdAt: 'desc' },
        ],
        include: {
          deacon: {
            select: {
              id: true,
              fullName: true,
              fullNameAm: true,
              title: true,
              titleAm: true,
              role: true,
              email: true,
            },
          },
          verifiedBy: {
            select: { id: true, fullName: true, fullNameAm: true, title: true, titleAm: true, role: true },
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

adminFinanceRouter.post(
  '/contributions',
  validateRequest({ body: AdminFinanceRecordSchema }),
  async (req, res, next) => {
    try {
      const contribution = await adminRecordFinanceContribution(
        req.authUser!.id,
        req.body,
        req.ip,
      );
      res.status(201).json({ contribution });
    } catch (error) {
      next(error);
    }
  },
);

adminFinanceRouter.patch(
  '/contributions/:id/verify',
  validateRequest({
    params: UuidParamSchema,
    body: AdminFinanceVerifySchema,
  }),
  async (req, res, next) => {
    try {
      const contribution = await adminVerifyFinanceContribution(
        req.authUser!.id,
        String(req.params.id),
        req.body.action,
        req.body.notes,
        req.ip,
      );
      res.status(200).json({ contribution });
    } catch (error) {
      next(error);
    }
  },
);

adminFinanceRouter.get(
  '/contributions/:id/receipt',
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      const row = await prisma.mewachoContribution.findUnique({
        where: { id: String(req.params.id) },
        select: { id: true, receiptImageUrl: true },
      });
      if (!row || !row.receiptImageUrl) {
        throw new NotFoundError('Receipt attachment not found.');
      }

      const wantsUrl = req.query.format === 'url';

      if (isB2ObjectKey(row.receiptImageUrl) && isB2Configured()) {
        if (wantsUrl) {
          const signed = await createPresignedDownloadUrl({
            key: row.receiptImageUrl,
            download: false,
          });
          res.status(200).json({
            url: signed.url,
            contentType: signed.contentType,
            expiresInSeconds: signed.expiresInSeconds,
            expiresAt: signed.expiresAt,
          });
          return;
        }

        const remote = await getB2ObjectStream({ key: row.receiptImageUrl });
        res.status(200);
        res.set({
          ...(remote.contentType ? { 'Content-Type': remote.contentType } : {}),
          ...(remote.contentLength !== undefined
            ? { 'Content-Length': String(remote.contentLength) }
            : {}),
          'Content-Disposition': 'inline',
        });
        remote.stream.pipe(res);
        return;
      }

      const filePath = resolveReceiptFilePath(row.receiptImageUrl);
      try {
        await fs.promises.access(filePath, fs.constants.R_OK);
      } catch {
        throw new NotFoundError('Receipt file not found on server.');
      }
      if (wantsUrl) {
        res.status(200).json({ url: null, fallback: 'blob' });
        return;
      }
      res.sendFile(filePath);
    } catch (error) {
      next(error);
    }
  },
);

adminFinanceRouter.delete(
  '/contributions/:id',
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const actorId = req.authUser!.id;
      const existing = await prisma.mewachoContribution.findUnique({
        where: { id },
      });
      if (!existing) {
        throw new NotFoundError('Mewacho contribution record not found.');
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

      await deleteStoredFileSafe('receipts', existing.receiptImageUrl);
      res.status(200).json({ deleted: true });
    } catch (error) {
      next(error);
    }
  },
);

adminFinanceRouter.get(
  '/reports',
  validateRequest({ query: AdminFinanceReportQuerySchema }),
  async (req, res, next) => {
    try {
      const q = req.query as {
        ethiopianYear?: string;
        ethiopianMonth?: string;
        paymentMethod?: MewachoPaymentMethod;
        status?: MewachoStatus;
      };

      const report = await buildFinancialReport({
        ...(q.ethiopianYear ? { ethiopianYear: Number(q.ethiopianYear) } : {}),
        ...(q.ethiopianMonth
          ? { ethiopianMonth: Number(q.ethiopianMonth) }
          : {}),
        ...(q.paymentMethod ? { paymentMethod: q.paymentMethod } : {}),
        ...(q.status ? { status: q.status } : {}),
      });

      res.status(200).json(report);
    } catch (error) {
      next(error);
    }
  },
);

adminFinanceRouter.get(
  '/reports/export',
  validateRequest({ query: AdminFinanceReportQuerySchema }),
  async (req, res, next) => {
    try {
      const q = req.query as {
        ethiopianYear?: string;
        ethiopianMonth?: string;
        paymentMethod?: MewachoPaymentMethod;
        status?: MewachoStatus;
      };

      const csv = await buildFinancialReportCsv({
        ...(q.ethiopianYear ? { ethiopianYear: Number(q.ethiopianYear) } : {}),
        ...(q.ethiopianMonth
          ? { ethiopianMonth: Number(q.ethiopianMonth) }
          : {}),
        ...(q.paymentMethod ? { paymentMethod: q.paymentMethod } : {}),
        ...(q.status ? { status: q.status } : {}),
      });

      const yearTag = q.ethiopianYear ? `-${q.ethiopianYear}` : '';
      const monthTag = q.ethiopianMonth ? `-m${q.ethiopianMonth}` : '';
      res.set({
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="mewacho-report${yearTag}${monthTag}.csv"`,
        'Cache-Control': 'no-store',
      });
      res.status(200).send(csv);
    } catch (error) {
      next(error);
    }
  },
);

adminFinanceRouter.get('/settings', async (_req, res, next) => {
  try {
    const settings = await getMewachoSettings();
    res.status(200).json({ settings });
  } catch (error) {
    next(error);
  }
});

adminFinanceRouter.put(
  '/settings',
  validateRequest({ body: MewachoSettingsUpdateSchema }),
  async (req, res, next) => {
    try {
      const settings = await updateMewachoSettings(
        req.authUser!.id,
        req.body,
        req.ip,
      );
      res.status(200).json({ settings });
    } catch (error) {
      next(error);
    }
  },
);

adminFinanceRouter.get(
  '/unpaid',
  validateRequest({ query: MewachoUnpaidQuerySchema }),
  async (req, res, next) => {
    try {
      const q = req.query as {
        ethiopianYear?: string;
        ethiopianMonth?: string;
      };
      const report = await getUnpaidMewachoReport({
        ...(q.ethiopianYear ? { ethiopianYear: Number(q.ethiopianYear) } : {}),
        ...(q.ethiopianMonth
          ? { ethiopianMonth: Number(q.ethiopianMonth) }
          : {}),
      });
      const { _rawUnpaidMembers: _raw, ...publicFinanceUnpaid } = report;
      res.status(200).json(publicFinanceUnpaid);
    } catch (error) {
      next(error);
    }
  },
);

adminFinanceRouter.post(
  '/reminders/send',
  validateRequest({ body: MewachoSendRemindersSchema }),
  async (req, res, next) => {
    try {
      const body = req.body as {
        ethiopianYear?: number;
        ethiopianMonth?: number;
        targetUserId?: string;
      };
      const result = await sendManualMewachoReminders({
        actorId: req.authUser!.id,
        ethiopianYear: body.ethiopianYear,
        ethiopianMonth: body.ethiopianMonth,
        targetUserId: body.targetUserId,
        ipAddress: req.ip,
      });
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
);

adminFinanceRouter.get('/reminders/logs', async (_req, res, next) => {
  try {
    const logs = await prisma.notificationLog.findMany({
      where: {
        type: 'SYSTEM',
        messagePreview: { contains: '[MEWACHO:' },
      },
      orderBy: { createdAt: 'desc' },
      take: 60,
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            fullNameAm: true,
            title: true,
            titleAm: true,
            role: true,
            email: true,
          },
        },
      },
    });
    res.status(200).json({ logs });
  } catch (error) {
    next(error);
  }
});

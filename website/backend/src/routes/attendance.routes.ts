import { Router } from 'express';
import { AccountStatus, AttendanceStatus, Role } from '@prisma/client';
import { z } from 'zod';
import {
  AttendanceBatchUpsertSchema,
  EthiopianYearSchema,
  UuidParamSchema,
} from '@mahbere/shared';
import { prisma } from '../lib/prisma.js';
import { BadRequestError, NotFoundError } from '../lib/errors.js';
import {
  authenticate,
  requireApproved,
  requireAttendanceAccess,
} from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { recordAuditLog } from '../services/audit.service.js';
import { formatZikrTeraResponse } from '../services/zikrTera.service.js';

export const attendanceRouter = Router();

attendanceRouter.use(authenticate, requireApproved);

// Approved deacons can view ONLY their own personal attendance history
attendanceRouter.get('/my', async (req, res, next) => {
  try {
    const records = await prisma.attendanceRecord.findMany({
      where: { deaconId: req.authUser!.id },
      orderBy: {
        zikrTera: { scheduledGregorianDate: 'desc' },
      },
      include: {
        zikrTera: {
          select: {
            id: true,
            ethiopianYear: true,
            ethiopianMonth: true,
            scheduledEthiopianDay: true,
            scheduledGregorianDate: true,
            status: true,
          },
        },
      },
    });

    res.status(200).json({
      records: records.map((r) => ({
        ...r,
        zikrTera: formatZikrTeraResponse(r.zikrTera),
      })),
    });
  } catch (error) {
    next(error);
  }
});

// Officer / Admin: view attendance roster for a specific Zikr Tera gathering
attendanceRouter.get(
  '/zikr-tera/:id',
  requireAttendanceAccess,
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      const zikrTeraId = String(req.params.id);
      const event = await prisma.zikrTeraEvent.findUnique({
        where: { id: zikrTeraId },
      });

      if (!event) {
        throw new NotFoundError('Zikr Tera gathering not found');
      }

      const [approvedMembers, existingRecords] = await Promise.all([
        prisma.user.findMany({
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
          },
        }),
        prisma.attendanceRecord.findMany({
          where: { zikrTeraId },
          include: {
            recordedBy: { select: { id: true, fullName: true } },
            updatedBy: { select: { id: true, fullName: true } },
          },
        }),
      ]);

      const recordByDeaconId = new Map(
        existingRecords.map((r) => [r.deaconId, r]),
      );

      const roster = approvedMembers.map((member) => {
        const rec = recordByDeaconId.get(member.id);
        return {
          deacon: member,
          status: rec?.status ?? null,
          notes: rec?.notes ?? null,
          recordedBy: rec?.recordedBy ?? null,
          updatedBy: rec?.updatedBy ?? null,
          updatedAt: rec?.updatedAt ?? null,
        };
      });

      res.status(200).json({
        event: formatZikrTeraResponse(event),
        roster,
      });
    } catch (error) {
      next(error);
    }
  },
);

// Officer / Admin: record or update attendance in batch
attendanceRouter.put(
  '/zikr-tera/:id',
  requireAttendanceAccess,
  validateRequest({
    params: UuidParamSchema,
    body: AttendanceBatchUpsertSchema,
  }),
  async (req, res, next) => {
    try {
      const zikrTeraId = String(req.params.id);
      const actorId = req.authUser!.id;
      const { records } = req.body as {
        records: Array<{
          deaconId: string;
          status: AttendanceStatus;
          notes?: string;
        }>;
      };

      const event = await prisma.zikrTeraEvent.findUnique({
        where: { id: zikrTeraId },
      });
      if (!event) {
        throw new NotFoundError('Zikr Tera gathering not found');
      }

      const deaconIds = Array.from(new Set(records.map((r) => r.deaconId)));
      const validMembers = await prisma.user.findMany({
        where: {
          id: { in: deaconIds },
          status: AccountStatus.APPROVED,
        },
        select: { id: true },
      });

      if (validMembers.length !== deaconIds.length) {
        throw new BadRequestError(
          'Attendance can only be recorded for existing APPROVED members',
        );
      }

      const saved = await prisma.$transaction(async (tx) => {
        const results = [];
        for (const entry of records) {
          const record = await tx.attendanceRecord.upsert({
            where: {
              zikrTeraId_deaconId: {
                zikrTeraId,
                deaconId: entry.deaconId,
              },
            },
            create: {
              zikrTeraId,
              deaconId: entry.deaconId,
              status: entry.status,
              notes: entry.notes ?? null,
              recordedById: actorId,
            },
            update: {
              status: entry.status,
              notes: entry.notes ?? null,
              updatedById: actorId,
            },
          });
          results.push(record);
        }

        await recordAuditLog(
          {
            actorId,
            action: 'ATTENDANCE_RECORDED',
            targetEntity: 'ZikrTeraEvent',
            targetId: zikrTeraId,
            metadata: {
              recordCount: results.length,
              presentCount: records.filter((r) => r.status === 'PRESENT')
                .length,
              absentCount: records.filter((r) => r.status === 'ABSENT').length,
              excusedCount: records.filter((r) => r.status === 'EXCUSED')
                .length,
            },
            ipAddress: req.ip,
          },
          tx,
        );

        return results;
      });

      res.status(200).json({ count: saved.length, records: saved });
    } catch (error) {
      next(error);
    }
  },
);

// Officer / Admin: monthly attendance summary reports
attendanceRouter.get(
  '/reports/monthly',
  requireAttendanceAccess,
  validateRequest({
    query: z.object({
      ethiopianYear: z.coerce
        .number()
        .pipe(EthiopianYearSchema)
        .optional(),
    }),
  }),
  async (req, res, next) => {
    try {
      const ethiopianYear = req.query.ethiopianYear
        ? Number(req.query.ethiopianYear)
        : undefined;

      const events = await prisma.zikrTeraEvent.findMany({
        where: ethiopianYear ? { ethiopianYear } : undefined,
        orderBy: [{ ethiopianYear: 'desc' }, { ethiopianMonth: 'desc' }],
        include: {
          attendanceRecords: {
            select: { status: true },
          },
        },
      });

      const report = events.map((event) => {
        const present = event.attendanceRecords.filter(
          (r) => r.status === 'PRESENT',
        ).length;
        const absent = event.attendanceRecords.filter(
          (r) => r.status === 'ABSENT',
        ).length;
        const excused = event.attendanceRecords.filter(
          (r) => r.status === 'EXCUSED',
        ).length;
        const totalRecorded = event.attendanceRecords.length;

        return {
          ...formatZikrTeraResponse({
            id: event.id,
            ethiopianYear: event.ethiopianYear,
            ethiopianMonth: event.ethiopianMonth,
            scheduledEthiopianDay: event.scheduledEthiopianDay,
            scheduledGregorianDate: event.scheduledGregorianDate,
            status: event.status,
          }),
          summary: {
            present,
            absent,
            excused,
            totalRecorded,
            attendanceRate:
              totalRecorded > 0
                ? Math.round((present / totalRecorded) * 100)
                : 0,
          },
        };
      });

      res.status(200).json({ report });
    } catch (error) {
      next(error);
    }
  },
);

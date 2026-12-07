import { AccountStatus, Role, ZikrTeraStatus } from '@prisma/client';
import { calculateZikrTeraDate, ETHIOPIAN_MONTHS } from '@mahbere/shared';
import { prisma } from '../lib/prisma.js';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../lib/errors.js';
import { recordAuditLog } from './audit.service.js';
import { createZikrTeraConfirmationNotifications } from './notification.service.js';
import { recordSkippedUnlinkedForZikrTera } from './telegram.service.js';

export const ASSIGNED_DEACON_SELECT = {
  id: true,
  fullName: true,
  fullNameAm: true,
  title: true,
  titleAm: true,
  role: true,
  publicTitle: true,
  publicTitleAm: true,
  avatarUrl: true,
} as const;

export function formatZikrTeraResponse<
  T extends {
    ethiopianYear: number;
    ethiopianMonth: number;
    scheduledEthiopianDay: number;
    scheduledGregorianDate: Date;
  },
>(event: T) {
  const monthMeta = ETHIOPIAN_MONTHS.find(
    (m) => m.month === event.ethiopianMonth,
  );
  return {
    ...event,
    ethiopianMonthNameEn: monthMeta?.english ?? '',
    ethiopianMonthNameAm: monthMeta?.amharic ?? '',
    gregorianIsoDate: event.scheduledGregorianDate.toISOString().slice(0, 10),
  };
}

export async function createZikrTeraEvent(
  input: { ethiopianYear: number; ethiopianMonth: number; notes?: string },
  actorId: string,
  ipAddress?: string,
) {
  const existing = await prisma.zikrTeraEvent.findUnique({
    where: {
      ethiopianYear_ethiopianMonth: {
        ethiopianYear: input.ethiopianYear,
        ethiopianMonth: input.ethiopianMonth,
      },
    },
  });

  if (existing) {
    throw new ConflictError(
      `Zikr Tera for ${input.ethiopianYear}/${input.ethiopianMonth} already exists`,
    );
  }

  const schedule = calculateZikrTeraDate(
    input.ethiopianYear,
    input.ethiopianMonth,
  );

  const scheduledGregorianDate = new Date(
    `${schedule.gregorianIsoDate}T00:00:00.000Z`,
  );

  const created = await prisma.$transaction(async (tx) => {
    const event = await tx.zikrTeraEvent.create({
      data: {
        ethiopianYear: schedule.ethiopianYear,
        ethiopianMonth: schedule.ethiopianMonth,
        referenceDay: schedule.referenceDay,
        scheduledEthiopianDay: schedule.scheduledEthiopianDate.day,
        scheduledGregorianDate,
        status: ZikrTeraStatus.DRAFT,
        notes: input.notes ?? null,
        createdById: actorId,
      },
    });

    await recordAuditLog(
      {
        actorId,
        action: 'ZIKR_TERA_CREATED',
        targetEntity: 'ZikrTeraEvent',
        targetId: event.id,
        metadata: {
          ethiopianYear: event.ethiopianYear,
          ethiopianMonth: event.ethiopianMonth,
          scheduledEthiopianDay: event.scheduledEthiopianDay,
          gregorianIsoDate: schedule.gregorianIsoDate,
        },
        ipAddress,
      },
      tx,
    );

    return event;
  });

  return formatZikrTeraResponse(created);
}

export async function assignDeaconsToZikrTera(
  zikrTeraId: string,
  input: { deaconIds: string[]; confirm: boolean; notes?: string },
  actorId: string,
  ipAddress?: string,
) {
  if (input.deaconIds.length !== 3 || new Set(input.deaconIds).size !== 3) {
    throw new BadRequestError(
      'Exactly 3 distinct approved deacons must be assigned',
    );
  }

  const existingEvent = await prisma.zikrTeraEvent.findUnique({
    where: { id: zikrTeraId },
    include: { assignments: { orderBy: { slotNumber: 'asc' } } },
  });

  if (!existingEvent) {
    throw new NotFoundError('Zikr Tera gathering not found');
  }

  if (existingEvent.status === ZikrTeraStatus.CANCELLED) {
    throw new BadRequestError('Cannot assign deacons to a cancelled Zikr Tera');
  }

  const approvedDeacons = await prisma.user.findMany({
    where: {
      id: { in: input.deaconIds },
      status: AccountStatus.APPROVED,
      role: { in: [Role.DEACON, Role.ATTENDANCE_OFFICER, Role.ADMIN] },
    },
    select: { id: true, fullName: true, fullNameAm: true },
  });

  if (approvedDeacons.length !== 3) {
    throw new BadRequestError(
      'All 3 assigned users must be APPROVED active Mahbere deacons',
    );
  }

  const previousDeaconIds = existingEvent.assignments.map((a) => a.deaconId);
  const isReassignment = previousDeaconIds.length > 0;
  const nextStatus = input.confirm
    ? ZikrTeraStatus.CONFIRMED
    : existingEvent.status;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.zikrTeraAssignment.deleteMany({
      where: { zikrTeraId },
    });

    await tx.zikrTeraAssignment.createMany({
      data: input.deaconIds.map((deaconId, index) => ({
        zikrTeraId,
        deaconId,
        slotNumber: index + 1,
        assignedById: actorId,
      })),
    });

    const event = await tx.zikrTeraEvent.update({
      where: { id: zikrTeraId },
      data: {
        status: nextStatus,
        confirmedAt:
          input.confirm && !existingEvent.confirmedAt
            ? new Date()
            : existingEvent.confirmedAt,
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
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
        action: isReassignment ? 'ZIKR_TERA_REASSIGNED' : 'ZIKR_TERA_ASSIGNED',
        targetEntity: 'ZikrTeraEvent',
        targetId: zikrTeraId,
        metadata: {
          previousDeaconIds,
          newDeaconIds: input.deaconIds,
          confirmed: input.confirm,
        },
        ipAddress,
      },
      tx,
    );

    return event;
  });

  if (input.confirm) {
    await Promise.all([
      createZikrTeraConfirmationNotifications(updated),
      recordSkippedUnlinkedForZikrTera(zikrTeraId),
    ]);
  }

  return formatZikrTeraResponse(updated);
}

export async function listZikrTeraEventsForUser(
  userId: string,
  role: string,
) {
  const isAdminOrOfficer = role === 'ADMIN' || role === 'ATTENDANCE_OFFICER';

  const events = await prisma.zikrTeraEvent.findMany({
    where: isAdminOrOfficer
      ? undefined
      : {
          status: {
            in: [ZikrTeraStatus.CONFIRMED, ZikrTeraStatus.COMPLETED],
          },
        },
    orderBy: [{ ethiopianYear: 'desc' }, { ethiopianMonth: 'desc' }],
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

  return events.map((event) => {
    const isCurrentUserAssigned = event.assignments.some(
      (a) => a.deaconId === userId,
    );
    const coServants = isCurrentUserAssigned
      ? event.assignments
          .filter((a) => a.deaconId !== userId)
          .map((a) => a.deacon)
      : [];
    return {
      ...formatZikrTeraResponse(event),
      isCurrentUserAssigned,
      coServants,
    };
  });
}

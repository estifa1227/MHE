import {
  AccountStatus,
  NotificationPriority,
  NotificationType,
  YearlyCommitteeRole,
  YearlyCommitteeStatus,
} from '@prisma/client';
import { getCurrentEthiopianDateInAddisAbaba } from '@mahbere/shared';
import { prisma } from '../lib/prisma.js';
import { BadRequestError, NotFoundError } from '../lib/errors.js';
import { recordAuditLog } from './audit.service.js';

export async function listActiveCommitteesForUser(userId: string) {
  const currentEthYear = getCurrentEthiopianDateInAddisAbaba().year;
  // Guard for unit tests that mock only a subset of Prisma models
  if (!prisma.yearlyCommitteeAssignment?.findMany) {
    return [];
  }

  return prisma.yearlyCommitteeAssignment.findMany({
    where: {
      userId,
      ethiopianYear: currentEthYear,
      status: YearlyCommitteeStatus.ACTIVE,
    },
    orderBy: [{ committeeRole: 'asc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      ethiopianYear: true,
      committeeRole: true,
      status: true,
      notes: true,
      createdAt: true,
    },
  });
}

export async function listCommitteeAssignments(filters: {
  ethiopianYear?: number;
  committeeRole?: YearlyCommitteeRole;
  status?: YearlyCommitteeStatus;
}) {
  return prisma.yearlyCommitteeAssignment.findMany({
    where: {
      ...(filters.ethiopianYear ? { ethiopianYear: filters.ethiopianYear } : {}),
      ...(filters.committeeRole ? { committeeRole: filters.committeeRole } : {}),
      ...(filters.status ? { status: filters.status } : {}),
    },
    orderBy: [{ ethiopianYear: 'desc' }, { status: 'asc' }, { createdAt: 'desc' }],
    include: {
      user: {
        select: {
          id: true,
          email: true,
          fullName: true,
          fullNameAm: true,
          role: true,
          status: true,
        },
      },
      assignedBy: {
        select: {
          id: true,
          fullName: true,
          fullNameAm: true,
        },
      },
    },
  });
}

export async function assignCommitteeMember(
  actorId: string,
  input: {
    userId: string;
    ethiopianYear: number;
    committeeRole: YearlyCommitteeRole;
    notes?: string | null;
  },
  ipAddress?: string,
) {
  const member = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { id: true, status: true, fullName: true, fullNameAm: true },
  });

  if (!member || member.status !== AccountStatus.APPROVED) {
    throw new BadRequestError(
      'Yearly committee roles can only be assigned to APPROVED members.',
    );
  }

  const roleLabelEn =
    input.committeeRole === YearlyCommitteeRole.FINANCE_CONTROLLER
      ? 'Finance & Mewacho Controller'
      : 'Attendance Controller';
  const roleLabelAm =
    input.committeeRole === YearlyCommitteeRole.FINANCE_CONTROLLER
      ? 'የገንዘብ እና መዋጮ ተቆጣጣሪ'
      : 'የመገኘት እና ክትትል ተቆጣጣሪ';

  return prisma.$transaction(async (tx) => {
    const assignment = await tx.yearlyCommitteeAssignment.upsert({
      where: {
        userId_ethiopianYear_committeeRole: {
          userId: input.userId,
          ethiopianYear: input.ethiopianYear,
          committeeRole: input.committeeRole,
        },
      },
      create: {
        userId: input.userId,
        ethiopianYear: input.ethiopianYear,
        committeeRole: input.committeeRole,
        status: YearlyCommitteeStatus.ACTIVE,
        assignedById: actorId,
        notes: input.notes ?? null,
      },
      update: {
        status: YearlyCommitteeStatus.ACTIVE,
        assignedById: actorId,
        notes: input.notes ?? null,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            fullNameAm: true,
            role: true,
            status: true,
          },
        },
        assignedBy: {
          select: { id: true, fullName: true, fullNameAm: true },
        },
      },
    });

    await tx.notification.create({
      data: {
        userId: input.userId,
        type: NotificationType.SYSTEM,
        priority: NotificationPriority.HIGH,
        titleEn: `${input.ethiopianYear} E.C. Committee Appointment: ${roleLabelEn}`,
        titleAm: `የ${input.ethiopianYear} ዓ.ም. የአገልግሎት ክፍል ምደባ፦ ${roleLabelAm}`,
        bodyEn: `You have been appointed as ${roleLabelEn} for the ${input.ethiopianYear} E.C. Mahbere term. New management tools are now visible in your portal sidebar.`,
        bodyAm: `ለ${input.ethiopianYear} ዓ.ም. የማኅበሩ ዓመታዊ ኃላፊነት «${roleLabelAm}» ሆነው ተመድበዋል። አዲሱ የሥራ ክፍል በዳሽቦርድዎ ላይ ተከፍቷል።`,
      },
    });

    await recordAuditLog(
      {
        actorId,
        action: 'YEARLY_COMMITTEE_ASSIGNED',
        targetEntity: 'YearlyCommitteeAssignment',
        targetId: assignment.id,
        metadata: {
          userId: input.userId,
          ethiopianYear: input.ethiopianYear,
          committeeRole: input.committeeRole,
          notes: input.notes ?? null,
        },
        ipAddress,
      },
      tx,
    );

    return assignment;
  });
}

export async function updateCommitteeAssignmentStatus(
  actorId: string,
  id: string,
  input: {
    status: YearlyCommitteeStatus;
    notes?: string | null;
  },
  ipAddress?: string,
) {
  const existing = await prisma.yearlyCommitteeAssignment.findUnique({
    where: { id },
  });
  if (!existing) {
    throw new NotFoundError('Yearly committee assignment not found.');
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.yearlyCommitteeAssignment.update({
      where: { id },
      data: {
        status: input.status,
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            fullNameAm: true,
            role: true,
            status: true,
          },
        },
        assignedBy: {
          select: { id: true, fullName: true, fullNameAm: true },
        },
      },
    });

    await recordAuditLog(
      {
        actorId,
        action: 'YEARLY_COMMITTEE_UPDATED',
        targetEntity: 'YearlyCommitteeAssignment',
        targetId: id,
        metadata: {
          previousStatus: existing.status,
          newStatus: input.status,
          ethiopianYear: existing.ethiopianYear,
          committeeRole: existing.committeeRole,
        },
        ipAddress,
      },
      tx,
    );

    return updated;
  });
}

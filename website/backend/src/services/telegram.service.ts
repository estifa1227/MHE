import crypto from 'node:crypto';
import {
  AccountStatus,
  NotificationDeliveryStatus,
  NotificationPriority,
  NotificationType,
  Role,
  ZikrTeraStatus,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { sha256Hex } from '../lib/crypto.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
} from '../lib/errors.js';
import { recordAuditLog } from './audit.service.js';
import { runScheduledZikrTeraReminderJob } from './notification.service.js';
import { formatZikrTeraResponse } from './zikrTera.service.js';

const LINK_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LINK_CODE_LENGTH = 8;
const LINK_CODE_TTL_MS = 10 * 60 * 1000;

export function normalizeLinkCode(rawCode: string): string {
  return rawCode.replace(/[\s-]+/g, '').toUpperCase();
}

export async function generateTelegramLinkCode(
  userId: string,
  ipAddress?: string,
): Promise<{ code: string; expiresAt: Date }> {
  const bytes = crypto.randomBytes(LINK_CODE_LENGTH);
  let raw = '';
  for (let i = 0; i < LINK_CODE_LENGTH; i += 1) {
    raw += LINK_CODE_ALPHABET[bytes[i]! % LINK_CODE_ALPHABET.length];
  }
  const formattedCode = `${raw.slice(0, 4)}-${raw.slice(4)}`;
  const codeHash = sha256Hex(raw);
  const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS);

  await prisma.$transaction(async (tx) => {
    // Invalidate previous unused codes for this user
    await tx.telegramLinkCode.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: new Date() },
    });

    await tx.telegramLinkCode.create({
      data: {
        userId,
        codeHash,
        expiresAt,
      },
    });

    await recordAuditLog(
      {
        actorId: userId,
        action: 'TELEGRAM_LINK_CODE_GENERATED',
        targetEntity: 'User',
        targetId: userId,
        metadata: { expiresAt: expiresAt.toISOString() },
        ipAddress,
      },
      tx,
    );
  });

  return { code: formattedCode, expiresAt };
}

export async function verifyAndLinkTelegramAccount(input: {
  code: string;
  telegramUserId: string;
  chatId: string;
}) {
  const normalized = normalizeLinkCode(input.code);
  const codeHash = sha256Hex(normalized);

  const linkCode = await prisma.telegramLinkCode.findUnique({
    where: { codeHash },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          fullNameAm: true,
          title: true,
          titleAm: true,
          role: true,
          status: true,
        },
      },
    },
  });

  if (!linkCode || linkCode.usedAt !== null || linkCode.expiresAt <= new Date()) {
    throw new BadRequestError('Invalid or expired Telegram verification code');
  }

  if (linkCode.user.status !== AccountStatus.APPROVED) {
    throw new ForbiddenError('Only approved accounts can link Telegram');
  }

  const existingTelegramOwner = await prisma.telegramLink.findUnique({
    where: { telegramUserId: input.telegramUserId },
  });

  if (
    existingTelegramOwner &&
    existingTelegramOwner.userId !== linkCode.userId
  ) {
    throw new ConflictError(
      'This Telegram account is already linked to another user',
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.telegramLinkCode.update({
      where: { id: linkCode.id },
      data: { usedAt: new Date() },
    });

    await tx.telegramLink.upsert({
      where: { userId: linkCode.userId },
      create: {
        userId: linkCode.userId,
        telegramUserId: input.telegramUserId,
        chatId: input.chatId,
        isActive: true,
      },
      update: {
        telegramUserId: input.telegramUserId,
        chatId: input.chatId,
        isActive: true,
        linkedAt: new Date(),
      },
    });

    await recordAuditLog(
      {
        actorId: linkCode.userId,
        action: 'TELEGRAM_ACCOUNT_LINKED',
        targetEntity: 'User',
        targetId: linkCode.userId,
        metadata: { telegramUserId: input.telegramUserId },
      },
      tx,
    );
  });

  return {
    linked: true,
    user: linkCode.user,
  };
}

export async function getTelegramBotMemberStatus(telegramUserId: string) {
  const link = await prisma.telegramLink.findUnique({
    where: { telegramUserId },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          fullNameAm: true,
          title: true,
          titleAm: true,
          role: true,
          status: true,
          telegramNotificationsEnabled: true,
        },
      },
    },
  });

  if (!link || !link.isActive) {
    return { linked: false, authorized: false, user: null };
  }

  return {
    linked: true,
    authorized: link.user.status === AccountStatus.APPROVED,
    user: link.user,
  };
}

export async function getUpcomingZikrTeraForTelegramUser(
  telegramUserId: string,
) {
  const link = await prisma.telegramLink.findUnique({
    where: { telegramUserId },
    include: {
      user: { select: { id: true, status: true } },
    },
  });

  if (!link || !link.isActive) {
    return { authorized: false, reason: 'UNLINKED', upcoming: null };
  }

  if (link.user.status !== AccountStatus.APPROVED) {
    return {
      authorized: false,
      reason: link.user.status,
      upcoming: null,
    };
  }

  const todayUtc = new Date(
    `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`,
  );
  const event = await prisma.zikrTeraEvent.findFirst({
    where: {
      status: ZikrTeraStatus.CONFIRMED,
      scheduledGregorianDate: { gte: todayUtc },
    },
    orderBy: { scheduledGregorianDate: 'asc' },
    include: {
      assignments: {
        orderBy: { slotNumber: 'asc' },
        include: {
          deacon: {
            select: {
              id: true,
              fullName: true,
              fullNameAm: true,
              title: true,
              titleAm: true,
              role: true,
            },
          },
        },
      },
    },
  });

  if (!event) {
    return { authorized: true, upcoming: null };
  }

  const isAssigned = event.assignments.some(
    (a) => a.deaconId === link.user.id,
  );
  return {
    authorized: true,
    upcoming: {
      ...formatZikrTeraResponse(event),
      isCurrentUserAssigned: isAssigned,
      coServants: isAssigned
        ? event.assignments
            .filter((a) => a.deaconId !== link.user.id)
            .map((a) => a.deacon)
        : [],
    },
  };
}

export async function recordSkippedUnlinkedForZikrTera(zikrTeraId: string) {
  const unlinkedMembers = await prisma.user.findMany({
    where: {
      status: AccountStatus.APPROVED,
      role: { in: [Role.DEACON, Role.ATTENDANCE_OFFICER, Role.ADMIN] },
      telegramNotificationsEnabled: true,
      OR: [
        { telegramLink: { is: null } },
        { telegramLink: { is: { isActive: false } } },
      ],
    },
    select: { id: true },
  });

  if (unlinkedMembers.length === 0) return;

  const existingSkipped = await prisma.notificationLog.findMany({
    where: {
      zikrTeraId,
      status: NotificationDeliveryStatus.SKIPPED_UNLINKED,
    },
    select: { userId: true },
  });
  const alreadyLogged = new Set(existingSkipped.map((x) => x.userId));

  const toCreate = unlinkedMembers.filter((m) => !alreadyLogged.has(m.id));
  if (toCreate.length === 0) return;

  await prisma.notificationLog.createMany({
    data: toCreate.map((m) => ({
      userId: m.id,
      zikrTeraId,
      type: NotificationType.ZIKR_TERA_ANNOUNCEMENT,
      status: NotificationDeliveryStatus.SKIPPED_UNLINKED,
      errorReason: 'User has not linked an active Telegram account',
    })),
  });
}

export async function getPendingTelegramDispatches() {
  // Keep in-app scheduled Sunday reminders in sync with Telegram dispatch polling
  await runScheduledZikrTeraReminderJob();

  const todayUtc = new Date(
    `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`,
  );

  const [confirmedEvents, reminderSetting, linkedApprovedUsers] =
    await Promise.all([
      prisma.zikrTeraEvent.findMany({
        where: {
          status: ZikrTeraStatus.CONFIRMED,
          scheduledGregorianDate: { gte: todayUtc },
        },
        orderBy: { scheduledGregorianDate: 'asc' },
        include: {
          assignments: {
            orderBy: { slotNumber: 'asc' },
            include: {
              deacon: {
                select: {
                  id: true,
                  fullName: true,
                  fullNameAm: true,
                  title: true,
                  titleAm: true,
                  role: true,
                  telegramLink: {
                    select: { chatId: true, isActive: true },
                  },
                },
              },
            },
          },
        },
      }),
      prisma.systemSetting.findUnique({
        where: { key: 'zikr_tera_reminder_days' },
      }),
      prisma.user.findMany({
        where: {
          status: AccountStatus.APPROVED,
          role: { in: [Role.DEACON, Role.ATTENDANCE_OFFICER, Role.ADMIN] },
          telegramNotificationsEnabled: true,
          telegramLink: { is: { isActive: true } },
        },
        select: {
          id: true,
          fullName: true,
          fullNameAm: true,
          telegramLink: { select: { chatId: true } },
        },
      }),
    ]);

  const reminderDays = Array.isArray(reminderSetting?.value)
    ? (reminderSetting.value as number[]).filter(
        (n) => Number.isInteger(n) && n >= 0,
      )
    : [3, 1];

  const dispatches: Array<{
    userId: string;
    chatId: string;
    zikrTeraId: string | null;
    type: NotificationType;
    reminderDaysBefore?: number;
    event?: ReturnType<typeof formatZikrTeraResponse>;
    assignedDeacons?: Array<{
      id: string;
      fullName: string;
      fullNameAm: string | null;
      title: string | null;
      titleAm: string | null;
      role: string;
    }>;
    customMessageAm?: string;
    testTag?: string;
  }> = [];

  for (const event of confirmedEvents) {
    const formattedEvent = formatZikrTeraResponse(event);
    const assignedDeacons = event.assignments.map((a) => ({
      id: a.deacon.id,
      fullName: a.deacon.fullName,
      fullNameAm: a.deacon.fullNameAm,
      title: a.deacon.title,
      titleAm: a.deacon.titleAm,
      role: a.deacon.role,
    }));
    const assignedIdSet = new Set(assignedDeacons.map((d) => d.id));

    const sentLogs = await prisma.notificationLog.findMany({
      where: {
        zikrTeraId: event.id,
        status: NotificationDeliveryStatus.SENT,
      },
      select: { userId: true, type: true, messagePreview: true },
    });

    const sentAssignmentUsers = new Set(
      sentLogs
        .filter((l) => l.type === NotificationType.ZIKR_TERA_ASSIGNMENT)
        .map((l) => l.userId),
    );
    const sentAnnouncementUsers = new Set(
      sentLogs
        .filter((l) => l.type === NotificationType.ZIKR_TERA_ANNOUNCEMENT)
        .map((l) => l.userId),
    );

    // 1. Assigned deacons notification
    for (const assignment of event.assignments) {
      const link = assignment.deacon.telegramLink;
      if (
        link?.isActive &&
        !sentAssignmentUsers.has(assignment.deacon.id)
      ) {
        dispatches.push({
          userId: assignment.deacon.id,
          chatId: link.chatId,
          zikrTeraId: event.id,
          type: NotificationType.ZIKR_TERA_ASSIGNMENT,
          event: formattedEvent,
          assignedDeacons,
        });
      }
    }

    // 2. Opted-in linked members announcement (non-assigned)
    for (const member of linkedApprovedUsers) {
      if (
        !assignedIdSet.has(member.id) &&
        member.telegramLink?.chatId &&
        !sentAnnouncementUsers.has(member.id)
      ) {
        dispatches.push({
          userId: member.id,
          chatId: member.telegramLink.chatId,
          zikrTeraId: event.id,
          type: NotificationType.ZIKR_TERA_ANNOUNCEMENT,
          event: formattedEvent,
          assignedDeacons,
        });
      }
    }

    // 3. Scheduled reminders (e.g., 3 days before, 1 day before)
    const daysUntilEvent = Math.round(
      (event.scheduledGregorianDate.getTime() - todayUtc.getTime()) /
        86_400_000,
    );

    if (reminderDays.includes(daysUntilEvent)) {
      const reminderTag = `[D-${daysUntilEvent}]`;
      const sentReminderUsersForDay = new Set(
        sentLogs
          .filter(
            (l) =>
              l.type === NotificationType.ZIKR_TERA_REMINDER &&
              l.messagePreview?.includes(reminderTag),
          )
          .map((l) => l.userId),
      );

      for (const member of linkedApprovedUsers) {
        if (
          member.telegramLink?.chatId &&
          !sentReminderUsersForDay.has(member.id)
        ) {
          dispatches.push({
            userId: member.id,
            chatId: member.telegramLink.chatId,
            zikrTeraId: event.id,
            type: NotificationType.ZIKR_TERA_REMINDER,
            reminderDaysBefore: daysUntilEvent,
            event: formattedEvent,
            assignedDeacons,
          });
        }
      }
    }
  }

  // 4. Queued manual SYSTEM & Mewacho Overdue notifications
  const dispatchWindowStart = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recentSystemNotifs = prisma.notification?.findMany
    ? ((await prisma.notification.findMany({
        where: {
          type: NotificationType.SYSTEM,
          OR: [
            { dedupeKey: { startsWith: 'test-notif:' } },
            { dedupeKey: { startsWith: 'MEWACHO_OVERDUE_' } },
            { dedupeKey: { startsWith: 'MEWACHO_MANUAL_' } },
          ],
          createdAt: { gte: dispatchWindowStart },
          user: {
            status: AccountStatus.APPROVED,
            telegramNotificationsEnabled: true,
            telegramLink: { is: { isActive: true } },
          },
        },
        select: {
          id: true,
          userId: true,
          dedupeKey: true,
          titleAm: true,
          bodyAm: true,
          user: {
            select: {
              telegramLink: { select: { chatId: true } },
            },
          },
        },
      })) ?? [])
    : [];

  if (Array.isArray(recentSystemNotifs) && recentSystemNotifs.length > 0) {
    const existingSystemLogs =
      (await prisma.notificationLog.findMany({
        where: {
          type: NotificationType.SYSTEM,
          createdAt: { gte: dispatchWindowStart },
          status: {
            in: [
              NotificationDeliveryStatus.SENT,
              NotificationDeliveryStatus.FAILED,
            ],
          },
        },
        select: { userId: true, messagePreview: true },
      })) ?? [];

    for (const notif of recentSystemNotifs) {
      const chatId = notif.user.telegramLink?.chatId;
      if (!chatId) continue;
      const isMewacho =
        notif.dedupeKey?.startsWith('MEWACHO_OVERDUE_') ||
        notif.dedupeKey?.startsWith('MEWACHO_MANUAL_');
      const dispatchTag = isMewacho
        ? `[MEWACHO:${notif.id}]`
        : `[TEST:${notif.id}]`;
      const alreadyDispatched = existingSystemLogs.some(
        (l) =>
          l.userId === notif.userId && l.messagePreview?.includes(dispatchTag),
      );
      if (alreadyDispatched) continue;

      dispatches.push({
        userId: notif.userId,
        chatId,
        zikrTeraId: null,
        type: NotificationType.SYSTEM,
        testTag: dispatchTag,
        customMessageAm: `${notif.titleAm}\n\n${notif.bodyAm}`,
      });
    }
  }

  return dispatches;
}

export interface DispatchReportInput {
  userId: string;
  zikrTeraId?: string | null;
  type: NotificationType;
  status: NotificationDeliveryStatus;
  messagePreview?: string;
  errorReason?: string | null;
}

export async function recordTelegramDispatchReports(
  reports: DispatchReportInput[],
): Promise<number> {
  if (reports.length === 0) return 0;
  await prisma.notificationLog.createMany({
    data: reports.map((r) => ({
      userId: r.userId,
      zikrTeraId: r.zikrTeraId ?? null,
      type: r.type,
      status: r.status,
      messagePreview: r.messagePreview ?? null,
      errorReason: r.errorReason ?? null,
      sentAt: r.status === NotificationDeliveryStatus.SENT ? new Date() : null,
    })),
  });
  return reports.length;
}

export async function sendTestNotification(input: {
  actorId: string;
  targetUserId?: string;
  titleEn: string;
  titleAm: string;
  bodyEn: string;
  bodyAm: string;
  ipAddress?: string;
}): Promise<{
  createdInAppCount: number;
  linkedTelegramTargets: number;
  skippedUnlinkedCount: number;
}> {
  const members = await prisma.user.findMany({
    where: {
      status: AccountStatus.APPROVED,
      role: { in: [Role.DEACON, Role.ATTENDANCE_OFFICER, Role.ADMIN] },
      ...(input.targetUserId ? { id: input.targetUserId } : {}),
    },
    select: {
      id: true,
      telegramNotificationsEnabled: true,
      telegramLink: { select: { isActive: true } },
    },
  });

  if (members.length === 0) {
    throw new BadRequestError('No approved matching members found for test notification.');
  }

  const batchKey = crypto.randomUUID();
  const linkedTargets = members.filter(
    (m) => m.telegramNotificationsEnabled && m.telegramLink?.isActive,
  );
  const unlinkedTargets = members.filter(
    (m) => !m.telegramNotificationsEnabled || !m.telegramLink?.isActive,
  );

  await prisma.$transaction(async (tx) => {
    await tx.notification.createMany({
      data: members.map((m) => ({
        userId: m.id,
        type: NotificationType.SYSTEM,
        priority: NotificationPriority.HIGH,
        dedupeKey: `test-notif:${batchKey}:${m.id}`,
        titleEn: input.titleEn,
        titleAm: input.titleAm,
        bodyEn: input.bodyEn,
        bodyAm: input.bodyAm,
      })),
    });

    if (unlinkedTargets.length > 0) {
      await tx.notificationLog.createMany({
        data: unlinkedTargets.map((m) => ({
          userId: m.id,
          type: NotificationType.SYSTEM,
          status: NotificationDeliveryStatus.SKIPPED_UNLINKED,
          messagePreview: `[TEST:${batchKey}]`,
          errorReason: 'User has not linked an active Telegram account',
        })),
      });
    }

    await recordAuditLog(
      {
        actorId: input.actorId,
        action: 'TEST_NOTIFICATION_SENT',
        targetEntity: 'Notification',
        targetId: input.targetUserId ?? batchKey,
        metadata: {
          createdInAppCount: members.length,
          linkedTelegramTargets: linkedTargets.length,
          skippedUnlinkedCount: unlinkedTargets.length,
        },
        ipAddress: input.ipAddress,
      },
      tx,
    );
  });

  return {
    createdInAppCount: members.length,
    linkedTelegramTargets: linkedTargets.length,
    skippedUnlinkedCount: unlinkedTargets.length,
  };
}

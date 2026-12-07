import crypto from 'node:crypto';
import {
  AccountStatus,
  MewachoStatus,
  NotificationDeliveryStatus,
  NotificationPriority,
  NotificationType,
  Role,
  YearlyCommitteeRole,
  YearlyCommitteeStatus,
} from '@prisma/client';
import {
  DEFAULT_MEWACHO_DUE_ETHIOPIAN_DAY,
  DEFAULT_MEWACHO_MONTHLY_AMOUNT_ETB,
  DEFAULT_MEWACHO_REMINDER_ENABLED,
  ETHIOPIAN_MONTHS,
  MAHBERE_BRANDING,
  MEWACHO_SETTING_KEYS,
  type EthiopianDateValue,
  type MewachoSettingsConfig,
  formatDeaconName,
  getCurrentEthiopianDateInAddisAbaba,
  isMewachoSatisfiedStatus,
} from '@mahbere/shared';
import { prisma } from '../lib/prisma.js';
import { BadRequestError } from '../lib/errors.js';
import { recordAuditLog } from './audit.service.js';

function getMonthLabels(month: number): { en: string; am: string } {
  const found = ETHIOPIAN_MONTHS.find((m) => m.month === month);
  return {
    en: found?.english ?? `Month ${month}`,
    am: found?.amharic ?? `ወር ${month}`,
  };
}

function parseIntSetting(
  raw: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  const num = Number(raw);
  if (Number.isInteger(num) && num >= min && num <= max) {
    return num;
  }
  return fallback;
}

function parseBooleanSetting(raw: unknown, fallback: boolean): boolean {
  if (typeof raw === 'boolean') return raw;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return fallback;
}

export async function getMewachoSettings(): Promise<MewachoSettingsConfig> {
  const rows = await prisma.systemSetting.findMany({
    where: {
      key: {
        in: [
          MEWACHO_SETTING_KEYS.dueDay,
          MEWACHO_SETTING_KEYS.monthlyAmountEtb,
          MEWACHO_SETTING_KEYS.reminderEnabled,
        ],
      },
    },
  });

  const byKey = new Map(rows.map((r) => [r.key, r.value]));

  return {
    mewachoDueEthiopianDay: parseIntSetting(
      byKey.get(MEWACHO_SETTING_KEYS.dueDay),
      DEFAULT_MEWACHO_DUE_ETHIOPIAN_DAY,
      1,
      30,
    ),
    mewachoMonthlyAmountEtb: parseIntSetting(
      byKey.get(MEWACHO_SETTING_KEYS.monthlyAmountEtb),
      DEFAULT_MEWACHO_MONTHLY_AMOUNT_ETB,
      1,
      1_000_000,
    ),
    mewachoReminderEnabled: parseBooleanSetting(
      byKey.get(MEWACHO_SETTING_KEYS.reminderEnabled),
      DEFAULT_MEWACHO_REMINDER_ENABLED,
    ),
  };
}

export async function updateMewachoSettings(
  actorId: string,
  input: MewachoSettingsConfig,
  ipAddress?: string,
): Promise<MewachoSettingsConfig> {
  const entries: Array<{ key: string; value: number | boolean; description: string }> = [
    {
      key: MEWACHO_SETTING_KEYS.dueDay,
      value: input.mewachoDueEthiopianDay,
      description:
        'Ethiopian day of month (1-30) after which unpaid Mewacho contributions become overdue',
    },
    {
      key: MEWACHO_SETTING_KEYS.monthlyAmountEtb,
      value: input.mewachoMonthlyAmountEtb,
      description: 'Default expected monthly Mewacho contribution amount in ETB',
    },
    {
      key: MEWACHO_SETTING_KEYS.reminderEnabled,
      value: input.mewachoReminderEnabled,
      description:
        'Whether automated overdue Mewacho reminders are sent after the monthly due day',
    },
  ];

  await prisma.$transaction(async (tx) => {
    for (const entry of entries) {
      await tx.systemSetting.upsert({
        where: { key: entry.key },
        create: {
          key: entry.key,
          value: entry.value,
          description: entry.description,
          updatedById: actorId,
        },
        update: {
          value: entry.value,
          updatedById: actorId,
        },
      });
    }

    await recordAuditLog(
      {
        actorId,
        action: 'MEWACHO_SETTINGS_UPDATED',
        targetEntity: 'SystemSetting',
        targetId: MEWACHO_SETTING_KEYS.dueDay,
        metadata: {
          mewachoDueEthiopianDay: input.mewachoDueEthiopianDay,
          mewachoMonthlyAmountEtb: input.mewachoMonthlyAmountEtb,
          mewachoReminderEnabled: input.mewachoReminderEnabled,
        },
        ipAddress,
      },
      tx,
    );
  });

  return input;
}

export interface UnpaidMewachoMemberDto {
  id: string;
  fullName: string;
  fullNameAm: string | null;
  title: string | null;
  titleAm: string | null;
  role: Role;
  email: string;
  phone: string | null;
  telegramLinked: boolean;
  telegramNotificationsEnabled: boolean;
  contributionStatus: MewachoStatus | 'UNPAID';
  daysOverdue: number;
  lastRemindedAt: string | null;
}

interface ActiveMemberRow {
  id: string;
  fullName: string;
  fullNameAm: string | null;
  title: string | null;
  titleAm: string | null;
  role: Role;
  email: string;
  phone: string | null;
  telegramNotificationsEnabled: boolean;
  telegramLink: { isActive: boolean; chatId: string } | null;
}

function computeDaysOverdue(
  targetYear: number,
  targetMonth: number,
  dueDay: number,
  today: EthiopianDateValue,
): number {
  const todayLinear = today.year * 360 + (today.month - 1) * 30 + today.day;
  const dueLinear = targetYear * 360 + (targetMonth - 1) * 30 + dueDay;
  return Math.max(0, todayLinear - dueLinear);
}

export async function getUnpaidMewachoReport(params?: {
  ethiopianYear?: number;
  ethiopianMonth?: number;
  currentEthiopianDate?: EthiopianDateValue;
}) {
  const today = params?.currentEthiopianDate ?? getCurrentEthiopianDateInAddisAbaba();
  const ethiopianYear = params?.ethiopianYear ?? today.year;
  const ethiopianMonth =
    params?.ethiopianMonth ?? Math.min(12, Math.max(1, today.month));
  const { en: monthNameEn, am: monthNameAm } = getMonthLabels(ethiopianMonth);

  const [settings, activeMembers, contributions, recentReminders] =
    await Promise.all([
      getMewachoSettings(),
      prisma.user.findMany({
        where: {
          status: AccountStatus.APPROVED,
          role: { in: [Role.DEACON, Role.ATTENDANCE_OFFICER, Role.ADMIN] },
        },
        orderBy: [{ fullName: 'asc' }],
        select: {
          id: true,
          fullName: true,
          fullNameAm: true,
          title: true,
          titleAm: true,
          role: true,
          email: true,
          phone: true,
          telegramNotificationsEnabled: true,
          telegramLink: {
            select: { isActive: true, chatId: true },
          },
        },
      }),
      prisma.mewachoContribution.findMany({
        where: {
          ethiopianYear,
          ethiopianMonth,
        },
        select: {
          deaconId: true,
          status: true,
        },
      }),
      prisma.notification.findMany({
        where: {
          type: NotificationType.SYSTEM,
          OR: [
            { dedupeKey: { startsWith: `MEWACHO_OVERDUE_${ethiopianYear}_${ethiopianMonth}_` } },
            { dedupeKey: { startsWith: `MEWACHO_MANUAL_${ethiopianYear}_${ethiopianMonth}_` } },
          ],
        },
        orderBy: { createdAt: 'desc' },
        select: { userId: true, createdAt: true },
      }),
    ]);

  const contribByDeaconId = new Map(
    contributions.map((c) => [c.deaconId, c.status]),
  );

  const lastRemindedByUserId = new Map<string, string>();
  for (const r of recentReminders) {
    if (!lastRemindedByUserId.has(r.userId)) {
      lastRemindedByUserId.set(r.userId, r.createdAt.toISOString());
    }
  }

  const daysOverdue = computeDaysOverdue(
    ethiopianYear,
    ethiopianMonth,
    settings.mewachoDueEthiopianDay,
    today,
  );

  const unpaidRaw: ActiveMemberRow[] = [];
  for (const member of activeMembers) {
    const status = contribByDeaconId.get(member.id);
    if (status && isMewachoSatisfiedStatus(status)) {
      continue;
    }
    unpaidRaw.push(member);
  }

  const unpaidMembers: UnpaidMewachoMemberDto[] = unpaidRaw.map((m) => ({
    id: m.id,
    fullName: m.fullName,
    fullNameAm: m.fullNameAm,
    title: m.title,
    titleAm: m.titleAm,
    role: m.role,
    email: m.email,
    phone: m.phone,
    telegramLinked: Boolean(m.telegramLink?.isActive),
    telegramNotificationsEnabled: m.telegramNotificationsEnabled,
    contributionStatus: contribByDeaconId.get(m.id) ?? 'UNPAID',
    daysOverdue,
    lastRemindedAt: lastRemindedByUserId.get(m.id) ?? null,
  }));

  return {
    ethiopianYear,
    ethiopianMonth,
    monthNameEn,
    monthNameAm,
    dueEthiopianDay: settings.mewachoDueEthiopianDay,
    monthlyAmountEtb: settings.mewachoMonthlyAmountEtb,
    reminderEnabled: settings.mewachoReminderEnabled,
    daysOverdue,
    totalApprovedMembers: activeMembers.length,
    paidCount: activeMembers.length - unpaidMembers.length,
    unpaidCount: unpaidMembers.length,
    unpaidMembers,
    _rawUnpaidMembers: unpaidRaw,
  };
}

function buildMemberOverdueCopy(params: {
  member: Pick<
    ActiveMemberRow,
    'fullName' | 'fullNameAm' | 'title' | 'titleAm' | 'role'
  >;
  ethiopianYear: number;
  monthNameEn: string;
  monthNameAm: string;
  dueEthiopianDay: number;
  monthlyAmountEtb: number;
}) {
  const memberNameAm = formatDeaconName(
    params.member.fullName,
    params.member.fullNameAm,
    {
      title: params.member.title,
      titleAm: params.member.titleAm,
      role: params.member.role,
      lang: 'am',
    },
  );

  return {
    titleEn: `${MAHBERE_BRANDING.shortNameEn} Mewacho Payment Reminder (${params.monthNameEn} ${params.ethiopianYear} E.C.)`,
    titleAm: `የ${MAHBERE_BRANDING.fullNameAm} የመዋጮ ክፍያ ማሳሰቢያ (${params.monthNameAm} ${params.ethiopianYear} ዓ.ም.)`,
    bodyEn:
      `${MAHBERE_BRANDING.fullNameEn} — Mewacho Reminder: Your monthly contribution for ${params.monthNameEn}, ${params.ethiopianYear} ` +
      `(${params.monthlyAmountEtb} ETB) is past the due day (${params.dueEthiopianDay}). ` +
      `Please submit via Telebirr, CBE, or Cash.`,
    bodyAm:
      `ውድ ${memberNameAm}፣ በ${MAHBERE_BRANDING.fullNameAm} የ${params.monthNameAm} ${params.ethiopianYear} ዓ.ም. ወርኃዊ መዋጮ ` +
      `(${params.monthlyAmountEtb} ብር) የመክፈያ ቀን (${params.dueEthiopianDay}) አልፏል። ` +
      `እባክዎ በቴሌብር፣ በንግድ ባንክ (CBE) ወይም በጥሬ ገንዘብ ገቢ በማድረግ ደረሰኙን በሲስተሙ ያስገቡ።`,
  };
}

function buildFinanceLeaderSummaryCopy(params: {
  unpaidCount: number;
  ethiopianYear: number;
  monthNameEn: string;
  monthNameAm: string;
  dueEthiopianDay: number;
}) {
  return {
    titleEn: `${MAHBERE_BRANDING.shortNameEn} Mewacho Overdue Summary — ${params.monthNameEn} ${params.ethiopianYear} E.C.`,
    titleAm: `የ${MAHBERE_BRANDING.fullNameAm} መዋጮ ያልከፈሉ አባላት ማጠቃለያ — ${params.monthNameAm} ${params.ethiopianYear} ዓ.ም.`,
    bodyEn:
      `${params.unpaidCount} approved ${MAHBERE_BRANDING.fullNameEn} member(s) have not yet paid their Mewacho contribution ` +
      `for ${params.monthNameEn}, ${params.ethiopianYear} (past due day ${params.dueEthiopianDay}). ` +
      `Open Mewacho & Financial Reports (/dashboard/admin/mewacho) to view the unpaid list.`,
    bodyAm:
      `በ${MAHBERE_BRANDING.fullNameAm} የ${params.monthNameAm} ${params.ethiopianYear} ዓ.ም. ወርኃዊ መዋጮ የመክፈያ ቀን (${params.dueEthiopianDay}) ` +
      `ያለፈ ሲሆን ${params.unpaidCount} የማኅበሩ አባላት እስካሁን ክፍያ አልፈጸሙም። ` +
      `ያልከፈሉ አባላትን ዝርዝር ለማየት እና ማሳሰቢያ ለመላክ በሲስተሙ ውስጥ «መዋጮ እና የፋይናንስ ሪፖርት» ` +
      `(/dashboard/admin/mewacho) ክፍልን ይመልከቱ።`,
  };
}

/**
 * Scheduled daily worker in Africa/Addis_Ababa time:
 * Detects unpaid members past `mewachoDueEthiopianDay`, creates idempotent monthly
 * in-app + Telegram-queued notifications for each unpaid member, and alerts ADMIN
 * + active current-year FINANCE_CONTROLLER leaders.
 */
export async function checkOverdueMewachoPayments(options?: {
  currentEthiopianDate?: EthiopianDateValue;
  force?: boolean;
}): Promise<{
  checkedDate: EthiopianDateValue;
  skippedReason?: string;
  unpaidCount: number;
  memberNotificationsCreated: number;
  leaderNotificationsCreated: number;
  skippedUnlinkedCount: number;
}> {
  const today =
    options?.currentEthiopianDate ?? getCurrentEthiopianDateInAddisAbaba();
  const settings = await getMewachoSettings();

  if (!settings.mewachoReminderEnabled && !options?.force) {
    return {
      checkedDate: today,
      skippedReason: 'REMINDERS_DISABLED',
      unpaidCount: 0,
      memberNotificationsCreated: 0,
      leaderNotificationsCreated: 0,
      skippedUnlinkedCount: 0,
    };
  }

  if (today.month > 12) {
    return {
      checkedDate: today,
      skippedReason: 'PAGUME_MONTH',
      unpaidCount: 0,
      memberNotificationsCreated: 0,
      leaderNotificationsCreated: 0,
      skippedUnlinkedCount: 0,
    };
  }

  if (today.day <= settings.mewachoDueEthiopianDay && !options?.force) {
    return {
      checkedDate: today,
      skippedReason: 'BEFORE_DUE_DAY',
      unpaidCount: 0,
      memberNotificationsCreated: 0,
      leaderNotificationsCreated: 0,
      skippedUnlinkedCount: 0,
    };
  }

  const report = await getUnpaidMewachoReport({
    ethiopianYear: today.year,
    ethiopianMonth: today.month,
    currentEthiopianDate: today,
  });

  if (report.unpaidMembers.length === 0) {
    return {
      checkedDate: today,
      skippedReason: 'ALL_PAID',
      unpaidCount: 0,
      memberNotificationsCreated: 0,
      leaderNotificationsCreated: 0,
      skippedUnlinkedCount: 0,
    };
  }

  const memberPrefix = `MEWACHO_OVERDUE_${today.year}_${today.month}_`;
  const summaryPrefix = `MEWACHO_OVERDUE_SUMMARY_${today.year}_${today.month}_`;

  const leaders = await prisma.user.findMany({
    where: {
      status: AccountStatus.APPROVED,
      OR: [
        { role: Role.ADMIN },
        {
          committeeAssignments: {
            some: {
              ethiopianYear: today.year,
              committeeRole: YearlyCommitteeRole.FINANCE_CONTROLLER,
              status: YearlyCommitteeStatus.ACTIVE,
            },
          },
        },
      ],
    },
    select: {
      id: true,
      telegramNotificationsEnabled: true,
      telegramLink: { select: { isActive: true } },
    },
  });

  const [existingMemberNotifs, existingLeaderNotifs] = await Promise.all([
    prisma.notification.findMany({
      where: {
        dedupeKey: {
          in: report._rawUnpaidMembers.map((m) => `${memberPrefix}${m.id}`),
        },
      },
      select: { userId: true },
    }),
    leaders.length > 0
      ? prisma.notification.findMany({
          where: {
            dedupeKey: {
              in: leaders.map((l) => `${summaryPrefix}${l.id}`),
            },
          },
          select: { userId: true },
        })
      : Promise.resolve([]),
  ]);

  const alreadyNotifiedMemberIds = new Set(
    existingMemberNotifs.map((n) => n.userId),
  );
  const alreadyNotifiedLeaderIds = new Set(
    existingLeaderNotifs.map((n) => n.userId),
  );

  const newUnpaidMembers = report._rawUnpaidMembers.filter(
    (m) => !alreadyNotifiedMemberIds.has(m.id),
  );
  const newLeaders = leaders.filter((l) => !alreadyNotifiedLeaderIds.has(l.id));

  let memberNotificationsCreated = 0;
  let leaderNotificationsCreated = 0;
  let skippedUnlinkedCount = 0;

  if (newUnpaidMembers.length > 0 || newLeaders.length > 0) {
    const memberNotifRows = newUnpaidMembers.map((member) => {
      const copy = buildMemberOverdueCopy({
        member,
        ethiopianYear: today.year,
        monthNameEn: report.monthNameEn,
        monthNameAm: report.monthNameAm,
        dueEthiopianDay: settings.mewachoDueEthiopianDay,
        monthlyAmountEtb: settings.mewachoMonthlyAmountEtb,
      });
      return {
        userId: member.id,
        type: NotificationType.SYSTEM,
        priority: NotificationPriority.HIGH,
        dedupeKey: `${memberPrefix}${member.id}`,
        ...copy,
      };
    });

    const summaryCopy = buildFinanceLeaderSummaryCopy({
      unpaidCount: report.unpaidCount,
      ethiopianYear: today.year,
      monthNameEn: report.monthNameEn,
      monthNameAm: report.monthNameAm,
      dueEthiopianDay: settings.mewachoDueEthiopianDay,
    });

    const leaderNotifRows = newLeaders.map((leader) => ({
      userId: leader.id,
      type: NotificationType.SYSTEM,
      priority: NotificationPriority.HIGH,
      dedupeKey: `${summaryPrefix}${leader.id}`,
      ...summaryCopy,
    }));

    const unlinkedLogs = [
      ...newUnpaidMembers.filter(
        (m) => !m.telegramNotificationsEnabled || !m.telegramLink?.isActive,
      ),
      ...newLeaders.filter(
        (l) => !l.telegramNotificationsEnabled || !l.telegramLink?.isActive,
      ),
    ].map((u) => ({
      userId: u.id,
      type: NotificationType.SYSTEM,
      status: NotificationDeliveryStatus.SKIPPED_UNLINKED,
      messagePreview: `[MEWACHO:${today.year}-${today.month}] Auto overdue notice`,
      errorReason: 'User has not linked an active Telegram account',
    }));

    await prisma.$transaction(async (tx) => {
      if (memberNotifRows.length > 0) {
        const res = await tx.notification.createMany({
          data: memberNotifRows,
          skipDuplicates: true,
        });
        memberNotificationsCreated = res.count;
      }

      if (leaderNotifRows.length > 0) {
        const res = await tx.notification.createMany({
          data: leaderNotifRows,
          skipDuplicates: true,
        });
        leaderNotificationsCreated = res.count;
      }

      if (unlinkedLogs.length > 0) {
        await tx.notificationLog.createMany({ data: unlinkedLogs });
        skippedUnlinkedCount = unlinkedLogs.length;
      }
    });
  }

  return {
    checkedDate: today,
    unpaidCount: report.unpaidCount,
    memberNotificationsCreated,
    leaderNotificationsCreated,
    skippedUnlinkedCount,
  };
}

/**
 * On-demand manual reminder dispatch from Finance Control UI (ADMIN or active FINANCE_CONTROLLER).
 */
export async function sendManualMewachoReminders(input: {
  actorId: string;
  ethiopianYear?: number;
  ethiopianMonth?: number;
  targetUserId?: string;
  ipAddress?: string;
}): Promise<{
  targetCount: number;
  createdInAppCount: number;
  linkedTelegramTargets: number;
  skippedUnlinkedCount: number;
  ethiopianYear: number;
  ethiopianMonth: number;
}> {
  const report = await getUnpaidMewachoReport({
    ethiopianYear: input.ethiopianYear,
    ethiopianMonth: input.ethiopianMonth,
  });

  const targets = input.targetUserId
    ? report._rawUnpaidMembers.filter((m) => m.id === input.targetUserId)
    : report._rawUnpaidMembers;

  if (input.targetUserId && targets.length === 0) {
    throw new BadRequestError(
      'Selected member is either not approved or has already submitted a contribution for this month.',
    );
  }

  if (targets.length === 0) {
    return {
      targetCount: 0,
      createdInAppCount: 0,
      linkedTelegramTargets: 0,
      skippedUnlinkedCount: 0,
      ethiopianYear: report.ethiopianYear,
      ethiopianMonth: report.ethiopianMonth,
    };
  }

  const batchId = crypto.randomUUID().slice(0, 8);
  const linkedTargets = targets.filter(
    (m) => m.telegramNotificationsEnabled && m.telegramLink?.isActive,
  );
  const unlinkedTargets = targets.filter(
    (m) => !m.telegramNotificationsEnabled || !m.telegramLink?.isActive,
  );

  await prisma.$transaction(async (tx) => {
    await tx.notification.createMany({
      data: targets.map((member) => {
        const copy = buildMemberOverdueCopy({
          member,
          ethiopianYear: report.ethiopianYear,
          monthNameEn: report.monthNameEn,
          monthNameAm: report.monthNameAm,
          dueEthiopianDay: report.dueEthiopianDay,
          monthlyAmountEtb: report.monthlyAmountEtb,
        });
        return {
          userId: member.id,
          type: NotificationType.SYSTEM,
          priority: NotificationPriority.HIGH,
          dedupeKey: `MEWACHO_MANUAL_${report.ethiopianYear}_${report.ethiopianMonth}_${batchId}_${member.id}`,
          ...copy,
        };
      }),
    });

    if (unlinkedTargets.length > 0) {
      await tx.notificationLog.createMany({
        data: unlinkedTargets.map((member) => ({
          userId: member.id,
          type: NotificationType.SYSTEM,
          status: NotificationDeliveryStatus.SKIPPED_UNLINKED,
          messagePreview: `[MEWACHO:${report.ethiopianYear}-${report.ethiopianMonth}:${batchId}] Manual reminder`,
          errorReason: 'User has not linked an active Telegram account',
        })),
      });
    }

    await recordAuditLog(
      {
        actorId: input.actorId,
        action: 'MEWACHO_REMINDERS_SENT',
        targetEntity: 'Notification',
        targetId: input.targetUserId ?? batchId,
        metadata: {
          ethiopianYear: report.ethiopianYear,
          ethiopianMonth: report.ethiopianMonth,
          targetCount: targets.length,
          linkedTelegramTargets: linkedTargets.length,
          skippedUnlinkedCount: unlinkedTargets.length,
        },
        ipAddress: input.ipAddress,
      },
      tx,
    );
  });

  return {
    targetCount: targets.length,
    createdInAppCount: targets.length,
    linkedTelegramTargets: linkedTargets.length,
    skippedUnlinkedCount: unlinkedTargets.length,
    ethiopianYear: report.ethiopianYear,
    ethiopianMonth: report.ethiopianMonth,
  };
}

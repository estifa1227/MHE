import {
  AccountStatus,
  NotificationPriority,
  NotificationType,
  Role,
  ZikrTeraStatus,
} from '@prisma/client';
import {
  ETHIOPIAN_MONTHS,
  formatDeaconName,
  formatEthiopianDateLocalized,
} from '@mahbere/shared';
import { prisma } from '../lib/prisma.js';

export interface ZikrTeraWithAssignmentsForNotify {
  id: string;
  ethiopianYear: number;
  ethiopianMonth: number;
  scheduledEthiopianDay: number;
  scheduledGregorianDate: Date;
  assignments: Array<{
    deaconId: string;
    deacon: {
      id: string;
      fullName: string;
      fullNameAm: string | null;
      title?: string | null;
      titleAm?: string | null;
      role?: string | null;
    };
  }>;
}

function getMonthLabels(month: number): { en: string; am: string } {
  const found = ETHIOPIAN_MONTHS.find((m) => m.month === month);
  return {
    en: found?.english ?? `Month ${month}`,
    am: found?.amharic ?? `ወር ${month}`,
  };
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function formatEthSlashDate(
  ethiopianDay: number,
  ethiopianMonth: number,
  ethiopianYear: number,
): string {
  return `${pad2(ethiopianDay)}/${pad2(ethiopianMonth)}/${ethiopianYear}`;
}

function formatMemberZikrInvitationAm(ddMmYyyyEth: string): string {
  return (
    `እንደምን ቆያቹ ወንድሞች ዲያቆናት\n` +
    `የማኅበረ እስጢፋኖስ አባላት በሙሉ እሁድ በቀን ${ddMmYyyyEth} ዓ.ም የቅዱስ እስጢፋኖስ የዝክር መርሐ ግብር ስለሚኖረን ከዐውደ ምህረት ፕሮግራም በኃላ በደ/መ/መ/ካ ግቢ ውስጥ በመገኘት የበረከቱ ተካፋይ እንድትሆኑ ስንል ጥሪያችንን እናስተላልፋለን።`
  );
}

type NotifyDeaconNameInput = {
  fullName: string;
  fullNameAm: string | null;
  title?: string | null;
  titleAm?: string | null;
  role?: string | null;
};

function formatDeaconListEn(deacons: NotifyDeaconNameInput[]): string {
  return deacons
    .map((d) =>
      formatDeaconName(d.fullName, d.fullNameAm, {
        title: d.title,
        titleAm: d.titleAm,
        role: d.role,
        lang: 'en',
      }),
    )
    .join(', ');
}

function formatDeaconListAm(deacons: NotifyDeaconNameInput[]): string {
  return deacons
    .map((d) =>
      formatDeaconName(d.fullName, d.fullNameAm, {
        title: d.title,
        titleAm: d.titleAm,
        role: d.role,
        lang: 'am',
      }),
    )
    .join('፣ ');
}

/**
 * Creates dual in-app notifications when a Zikr Tera gathering and its 3 deacons are confirmed:
 * - High-priority personalized assignment alert to the 3 assigned deacons (naming co-servants)
 * - Normal-priority gathering announcement to all other approved active members
 */
export async function createZikrTeraConfirmationNotifications(
  event: ZikrTeraWithAssignmentsForNotify,
): Promise<{ createdCount: number }> {
  const members = await prisma.user.findMany({
    where: {
      status: AccountStatus.APPROVED,
      role: { in: [Role.DEACON, Role.ATTENDANCE_OFFICER, Role.ADMIN] },
    },
    select: { id: true },
  });

  if (members.length === 0) {
    return { createdCount: 0 };
  }

  const { en: monthEn, am: monthAm } = getMonthLabels(event.ethiopianMonth);
  const gregorianIso = event.scheduledGregorianDate.toISOString().slice(0, 10);
  const ecDate = {
    year: event.ethiopianYear,
    month: event.ethiopianMonth,
    day: event.scheduledEthiopianDay,
  };
  const ethDateEn = formatEthiopianDateLocalized(ecDate, 'en');
  const ethDateAm = `${formatEthiopianDateLocalized(ecDate, 'am')} (${formatEthiopianDateLocalized(ecDate, 'am', { useGeez: true })})`;
  const ddMmYyyyEth = formatEthSlashDate(
    event.scheduledEthiopianDay,
    event.ethiopianMonth,
    event.ethiopianYear,
  );
  void monthEn;
  void monthAm;

  const assignedDeacons = event.assignments.map((a) => a.deacon);
  const assignedIds = new Set(assignedDeacons.map((d) => d.id));
  const dedupeKey = `zikr-confirm:${event.id}`;

  const rows = members.map((member) => {
    if (assignedIds.has(member.id)) {
      const coServants = assignedDeacons.filter((d) => d.id !== member.id);
      const coNamesEn = formatDeaconListEn(coServants);
      const coNamesAm = formatDeaconListAm(coServants);

      return {
        userId: member.id,
        zikrTeraId: event.id,
        type: NotificationType.ZIKR_TERA_ASSIGNMENT,
        priority: NotificationPriority.HIGH,
        dedupeKey,
        titleEn: `Zikr Tera Service Assignment (${ethDateEn})`,
        titleAm: `የዝክር ተራ የአገልግሎት ምደባ (${ethDateAm})`,
        bodyEn: `You are assigned as one of the 3 serving deacons for the upcoming Sunday Zikr Tera on ${ethDateEn} (${gregorianIso}). Co-serving deacons: ${coNamesEn}.`,
        bodyAm: `መጪው እሁድ ${ethDateAm} (${gregorianIso}) ለሚከበረው ዝክር ተራ ከተመደቡት 3 ዲያቆናት መካከል ተመድበዋል። አብረውዎ የሚያገለግሉት፦ ${coNamesAm}።`,
      };
    }

    return {
      userId: member.id,
      zikrTeraId: event.id,
      type: NotificationType.ZIKR_TERA_ANNOUNCEMENT,
      priority: NotificationPriority.NORMAL,
      dedupeKey,
      titleEn: `Mahbere Estifanos Zikr Invitation — Sunday (${ddMmYyyyEth} E.C.)`,
      titleAm: `የማኅበረ እስጢፋኖስ የዝክር መርሐ ግብር ጥሪ — እሁድ ${ddMmYyyyEth} ዓ.ም`,
      bodyEn: `To all members of Arba Minch De/Me/Medhanealem Cathedral Mahbere Estifanos: We will have the Saint Stephen Zikr program on Sunday, ${ddMmYyyyEth} E.C. (${ethDateEn} / ${gregorianIso}). We invite you to attend after the Awde Mihret program inside D/M/M/K compound and partake in the blessing.`,
      bodyAm: formatMemberZikrInvitationAm(ddMmYyyyEth),
    };
  });

  await prisma.$transaction(async (tx) => {
    // Replace any previous confirmation notifications for this event (supports reassignment)
    await tx.notification.deleteMany({
      where: {
        zikrTeraId: event.id,
        dedupeKey,
      },
    });
    await tx.notification.createMany({
      data: rows,
    });
  });

  return { createdCount: rows.length };
}

/**
 * Scheduled reminder worker: creates deduplicated in-app coming-Sunday reminders
 * for all approved members at configured day offsets (default [3, 1]).
 */
export async function runScheduledZikrTeraReminderJob(): Promise<{
  eventsChecked: number;
  notificationsCreated: number;
}> {
  const todayUtc = new Date(
    `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`,
  );

  const [confirmedEvents, reminderSetting, approvedMembers] = await Promise.all([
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
              select: { id: true, fullName: true, fullNameAm: true },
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
      },
      select: { id: true },
    }),
  ]);

  if (confirmedEvents.length === 0 || approvedMembers.length === 0) {
    return { eventsChecked: confirmedEvents.length, notificationsCreated: 0 };
  }

  const reminderDays = Array.isArray(reminderSetting?.value)
    ? (reminderSetting.value as number[]).filter(
        (n) => Number.isInteger(n) && n >= 0,
      )
    : [3, 1];

  let notificationsCreated = 0;

  for (const event of confirmedEvents) {
    const daysUntilEvent = Math.round(
      (event.scheduledGregorianDate.getTime() - todayUtc.getTime()) /
        86_400_000,
    );

    if (!reminderDays.includes(daysUntilEvent)) {
      continue;
    }

    const { en: monthEn } = getMonthLabels(event.ethiopianMonth);
    const gregorianIso = event.scheduledGregorianDate.toISOString().slice(0, 10);
    const ethDateEn = `${monthEn} ${event.scheduledEthiopianDay}, ${event.ethiopianYear} E.C.`;
    const ddMmYyyyEth = formatEthSlashDate(
      event.scheduledEthiopianDay,
      event.ethiopianMonth,
      event.ethiopianYear,
    );
    const dedupeKey = `zikr-reminder:${event.id}:D-${daysUntilEvent}`;

    const dayLabelEn =
      daysUntilEvent === 0
        ? 'today'
        : daysUntilEvent === 1
          ? 'tomorrow (in 1 day)'
          : `in ${daysUntilEvent} days`;

    const result = await prisma.notification.createMany({
      data: approvedMembers.map((member) => ({
        userId: member.id,
        zikrTeraId: event.id,
        type: NotificationType.ZIKR_TERA_REMINDER,
        priority: NotificationPriority.HIGH,
        dedupeKey,
        titleEn: `Mahbere Estifanos Zikr Reminder — Coming Sunday (${ddMmYyyyEth} E.C.)`,
        titleAm: `የማኅበረ እስጢፋኖስ የዝክር መርሐ ግብር ማስታወሻ — እሁድ ${ddMmYyyyEth} ዓ.ም`,
        bodyEn: `Reminder (${dayLabelEn}): Mahbere Estifanos Zikr program will be held on Sunday, ${ddMmYyyyEth} E.C. (${ethDateEn} / ${gregorianIso}) after the Awde Mihret program inside D/M/M/K compound.`,
        bodyAm: formatMemberZikrInvitationAm(ddMmYyyyEth),
      })),
      skipDuplicates: true,
    });

    notificationsCreated += result.count;
  }

  return {
    eventsChecked: confirmedEvents.length,
    notificationsCreated,
  };
}

import type { Prisma } from '@prisma/client';
import {
  getCurrentEthiopianDateInAddisAbaba,
  getEthiopianCalendarDayInfo,
  getEthiopianMonthDays,
} from '@mahbere/shared';
import { prisma } from '../lib/prisma.js';
import { BadRequestError } from '../lib/errors.js';
import { recordAuditLog } from './audit.service.js';

export interface DailyLiturgicalUpsertInput {
  ethiopianMonth: number;
  ethiopianDay: number;
  ethiopianYear?: number | null;
  metasebiyaAmharic: string;
  misbakGeEz: string;
  misbakAmharic: string;
  synaxariumTitle: string;
  synaxariumSummary: string;
}

export async function getPublicDailyLiturgicalReading(query: {
  month?: number;
  day?: number;
  year?: number;
}) {
  const todayEc = getCurrentEthiopianDateInAddisAbaba();
  const targetYear = query.year ?? todayEc.year;
  const targetMonth = query.month ?? todayEc.month;
  const targetDay = query.day ?? todayEc.day;

  let dateInfo;
  try {
    dateInfo = getEthiopianCalendarDayInfo(targetYear, targetMonth, targetDay);
  } catch (err) {
    throw new BadRequestError(
      err instanceof Error ? err.message : 'Invalid Ethiopian calendar date',
    );
  }

  const candidates = await prisma.dailyLiturgicalReading.findMany({
    where: {
      ethiopianMonth: targetMonth,
      ethiopianDay: targetDay,
      OR: [{ ethiopianYear: targetYear }, { ethiopianYear: null }],
    },
    select: {
      id: true,
      ethiopianMonth: true,
      ethiopianDay: true,
      ethiopianYear: true,
      metasebiyaAmharic: true,
      misbakGeEz: true,
      misbakAmharic: true,
      synaxariumTitle: true,
      synaxariumSummary: true,
      updatedAt: true,
    },
  });

  const yearSpecific = candidates.find((c) => c.ethiopianYear === targetYear);
  const recurring = candidates.find((c) => c.ethiopianYear === null);
  const selected = yearSpecific ?? recurring ?? null;

  return {
    dateInfo,
    isToday:
      targetYear === todayEc.year &&
      targetMonth === todayEc.month &&
      targetDay === todayEc.day,
    source: yearSpecific ? 'YEAR_OVERRIDE' : recurring ? 'RECURRING' : 'DEFAULT_MONTHLY',
    reading: {
      id: selected?.id ?? null,
      ethiopianMonth: targetMonth,
      ethiopianDay: targetDay,
      ethiopianYear: selected?.ethiopianYear ?? null,
      metasebiyaAmharic:
        selected?.metasebiyaAmharic || dateInfo.defaultCommemoration.amharic,
      metasebiyaEnglish: dateInfo.defaultCommemoration.english,
      misbakGeEz: selected?.misbakGeEz ?? '',
      misbakAmharic: selected?.misbakAmharic ?? '',
      synaxariumTitle: selected?.synaxariumTitle ?? '',
      synaxariumSummary: selected?.synaxariumSummary ?? '',
      updatedAt: selected?.updatedAt ?? null,
    },
  };
}

function validateReadingDate(input: DailyLiturgicalUpsertInput): void {
  const maxDays = getEthiopianMonthDays(
    input.ethiopianYear ?? 2019,
    input.ethiopianMonth,
  );
  if (input.ethiopianDay < 1 || input.ethiopianDay > maxDays) {
    throw new BadRequestError(
      `Invalid Ethiopian day ${input.ethiopianDay} for month ${input.ethiopianMonth} (valid: 1..${maxDays})`,
    );
  }
}

async function saveReadingTx(
  tx: Prisma.TransactionClient,
  input: DailyLiturgicalUpsertInput,
  actorId: string,
) {
  const yearVal = input.ethiopianYear ?? null;
  const existing = await tx.dailyLiturgicalReading.findFirst({
    where: {
      ethiopianMonth: input.ethiopianMonth,
      ethiopianDay: input.ethiopianDay,
      ethiopianYear: yearVal,
    },
  });

  if (existing) {
    return tx.dailyLiturgicalReading.update({
      where: { id: existing.id },
      data: {
        metasebiyaAmharic: input.metasebiyaAmharic,
        misbakGeEz: input.misbakGeEz,
        misbakAmharic: input.misbakAmharic,
        synaxariumTitle: input.synaxariumTitle,
        synaxariumSummary: input.synaxariumSummary,
        updatedById: actorId,
      },
    });
  }

  return tx.dailyLiturgicalReading.create({
    data: {
      ethiopianMonth: input.ethiopianMonth,
      ethiopianDay: input.ethiopianDay,
      ethiopianYear: yearVal,
      metasebiyaAmharic: input.metasebiyaAmharic,
      misbakGeEz: input.misbakGeEz,
      misbakAmharic: input.misbakAmharic,
      synaxariumTitle: input.synaxariumTitle,
      synaxariumSummary: input.synaxariumSummary,
      updatedById: actorId,
    },
  });
}

export async function upsertDailyLiturgicalReading(
  input: DailyLiturgicalUpsertInput,
  actorId: string,
  ipAddress?: string,
) {
  validateReadingDate(input);

  return prisma.$transaction(async (tx) => {
    const saved = await saveReadingTx(tx, input, actorId);
    await recordAuditLog(
      {
        actorId,
        action: 'DAILY_LITURGICAL_SAVED',
        targetEntity: 'DailyLiturgicalReading',
        targetId: saved.id,
        metadata: {
          ethiopianMonth: saved.ethiopianMonth,
          ethiopianDay: saved.ethiopianDay,
          ethiopianYear: saved.ethiopianYear,
        },
        ipAddress,
      },
      tx,
    );
    return saved;
  });
}

export async function bulkUpsertDailyLiturgicalReadings(
  readings: DailyLiturgicalUpsertInput[],
  actorId: string,
  ipAddress?: string,
) {
  for (const r of readings) {
    validateReadingDate(r);
  }

  return prisma.$transaction(async (tx) => {
    const results = [];
    for (const r of readings) {
      results.push(await saveReadingTx(tx, r, actorId));
    }

    await recordAuditLog(
      {
        actorId,
        action: 'DAILY_LITURGICAL_BULK_SAVED',
        targetEntity: 'DailyLiturgicalReading',
        targetId: 'bulk',
        metadata: { count: results.length },
        ipAddress,
      },
      tx,
    );

    return results;
  });
}

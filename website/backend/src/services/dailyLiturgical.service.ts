import type { Prisma } from '@prisma/client';
import {
  getCurrentEthiopianDateInAddisAbaba,
  getEthiopianCalendarDayInfo,
  getEthiopianMonthDays,
  getOrthodoxFastingForDate,
} from '@mahbere/shared';
import { prisma } from '../lib/prisma.js';
import { BadRequestError } from '../lib/errors.js';
import { recordAuditLog } from './audit.service.js';
import {
  fetchExternalLiturgicalData,
  mergeCommemorationTexts,
  type ExternalLiturgicalData,
} from './externalLiturgical.service.js';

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
  allowExternalInTest?: boolean;
  fetchFn?: typeof fetch;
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

  const localFasting = getOrthodoxFastingForDate(
    targetYear,
    targetMonth,
    targetDay,
  );
  const isToday =
    targetYear === todayEc.year &&
    targetMonth === todayEc.month &&
    targetDay === todayEc.day;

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
      updatedById: true,
      updatedAt: true,
    },
  });

  const yearSpecific = candidates.find((c) => c.ethiopianYear === targetYear);
  const recurring = candidates.find((c) => c.ethiopianYear === null);
  const selected = yearSpecific ?? recurring ?? null;

  const hasMissingText =
    !selected ||
    !selected.misbakGeEz?.trim() ||
    !selected.synaxariumSummary?.trim();
  const shouldFetchExternal =
    hasMissingText &&
    (process.env.NODE_ENV !== 'test' || Boolean(query.allowExternalInTest));

  let externalData: ExternalLiturgicalData | null = null;
  if (shouldFetchExternal) {
    externalData = await fetchExternalLiturgicalData({
      year: targetYear,
      month: targetMonth,
      day: targetDay,
      isToday,
      fetchFn: query.fetchFn,
    });
  }

  const baseMetasebiya = selected?.metasebiyaAmharic?.trim()
    ? selected.metasebiyaAmharic
    : dateInfo.defaultCommemoration.amharic;
  const metasebiyaAmharic =
    selected?.updatedById != null && selected.metasebiyaAmharic?.trim()
      ? selected.metasebiyaAmharic
      : externalData?.commemorationAmharic
        ? mergeCommemorationTexts(
            baseMetasebiya,
            externalData.commemorationAmharic,
          )
        : baseMetasebiya;

  const misbakGeEz = selected?.misbakGeEz?.trim()
    ? selected.misbakGeEz
    : (externalData?.misbakGeEz ?? '');
  const misbakAmharic = selected?.misbakAmharic?.trim()
    ? selected.misbakAmharic
    : (externalData?.misbakAmharic ?? '');
  const synaxariumTitle = selected?.synaxariumTitle?.trim()
    ? selected.synaxariumTitle
    : (externalData?.synaxariumTitle ?? '');
  const synaxariumSummary = selected?.synaxariumSummary?.trim()
    ? selected.synaxariumSummary
    : (externalData?.synaxariumSummary ?? '');

  // Cache external readings into PostgreSQL for subsequent fast/offline reads
  if (
    !selected &&
    externalData &&
    (misbakGeEz || synaxariumSummary) &&
    typeof prisma.dailyLiturgicalReading?.upsert === 'function'
  ) {
    try {
      await prisma.dailyLiturgicalReading.upsert({
        where: {
          ethiopianMonth_ethiopianDay_ethiopianYear: {
            ethiopianMonth: targetMonth,
            ethiopianDay: targetDay,
            ethiopianYear: targetYear,
          },
        },
        create: {
          ethiopianMonth: targetMonth,
          ethiopianDay: targetDay,
          ethiopianYear: targetYear,
          metasebiyaAmharic,
          misbakGeEz,
          misbakAmharic,
          synaxariumTitle,
          synaxariumSummary,
          updatedById: null,
        },
        update: {
          metasebiyaAmharic,
          misbakGeEz,
          misbakAmharic,
          synaxariumTitle,
          synaxariumSummary,
        },
      });
    } catch {
      // Non-fatal: in-memory cache and current response remain valid
    }
  }

  const source = yearSpecific
    ? 'YEAR_OVERRIDE'
    : recurring
      ? 'RECURRING'
      : externalData && (misbakGeEz || synaxariumSummary)
        ? 'EXTERNAL_API'
        : 'DEFAULT_MONTHLY';

  return {
    dateInfo,
    isToday,
    source,
    reading: {
      id: selected?.id ?? null,
      ethiopianMonth: targetMonth,
      ethiopianDay: targetDay,
      ethiopianYear: selected?.ethiopianYear ?? null,
      metasebiyaAmharic,
      metasebiyaEnglish: dateInfo.defaultCommemoration.english,
      fastingLabelAm:
        localFasting?.labelAm || externalData?.fastingPeriodAmharic || '',
      fastingLabelEn:
        localFasting?.labelEn || externalData?.fastingPeriodEnglish || '',
      misbakGeEz,
      misbakAmharic,
      synaxariumTitle,
      synaxariumSummary,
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

import Kenat, { toEC, toGC } from 'kenat';
import type {
  EthiopianDateValue,
  GregorianDateValue,
  ZikrTeraScheduleResult,
} from '../types/domain.js';

export interface EthiopianMonthMetadata {
  month: number;
  english: string;
  amharic: string;
}

export const ETHIOPIAN_MONTHS: readonly EthiopianMonthMetadata[] = [
  { month: 1, english: 'Meskerem', amharic: 'መስከረም' },
  { month: 2, english: 'Tikimt', amharic: 'ጥቅምት' },
  { month: 3, english: 'Hidar', amharic: 'ኅዳር' },
  { month: 4, english: 'Tahsas', amharic: 'ታኅሣሥ' },
  { month: 5, english: 'Tir', amharic: 'ጥር' },
  { month: 6, english: 'Yekatit', amharic: 'የካቲት' },
  { month: 7, english: 'Megabit', amharic: 'መጋቢት' },
  { month: 8, english: 'Miyazya', amharic: 'ሚያዝያ' },
  { month: 9, english: 'Ginbot', amharic: 'ግንቦት' },
  { month: 10, english: 'Sene', amharic: 'ሰኔ' },
  { month: 11, english: 'Hamle', amharic: 'ሐምሌ' },
  { month: 12, english: 'Nehase', amharic: 'ነሐሴ' },
  { month: 13, english: 'Pagume', amharic: 'ጳጉሜን' },
] as const;

export const ZIKR_TERA_REFERENCE_DAY = 17 as const;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function getEthiopianMonthMetadata(month: number): EthiopianMonthMetadata {
  const found = ETHIOPIAN_MONTHS.find((m) => m.month === month);
  if (!found) {
    throw new RangeError(
      `Invalid Ethiopian month: ${month}. Must be an integer between 1 and 13.`,
    );
  }
  return found;
}

/**
 * In the Ethiopian calendar, a year is a leap year when (year % 4 === 3),
 * giving Pagume 6 days instead of 5. Verified through Kenat.
 */
export function isEthiopianLeapYear(ethiopianYear: number): boolean {
  if (!Number.isInteger(ethiopianYear) || ethiopianYear < 1) {
    throw new RangeError(`Invalid Ethiopian year: ${ethiopianYear}`);
  }
  return new Kenat({ year: ethiopianYear, month: 1, day: 1 }).isLeapYear();
}

export function getEthiopianMonthDays(
  ethiopianYear: number,
  ethiopianMonth: number,
): number {
  getEthiopianMonthMetadata(ethiopianMonth);
  if (ethiopianMonth <= 12) {
    return 30;
  }
  return isEthiopianLeapYear(ethiopianYear) ? 6 : 5;
}

export function ethiopianToGregorian(
  date: EthiopianDateValue,
): GregorianDateValue {
  const maxDays = getEthiopianMonthDays(date.year, date.month);
  if (!Number.isInteger(date.day) || date.day < 1 || date.day > maxDays) {
    throw new RangeError(
      `Invalid Ethiopian day ${date.day} for ${date.year}-${date.month} (valid: 1..${maxDays}).`,
    );
  }
  const gc = toGC(date.year, date.month, date.day);
  return { year: gc.year, month: gc.month, day: gc.day };
}

export function gregorianToEthiopian(
  date: GregorianDateValue,
): EthiopianDateValue {
  const ec = toEC(date.year, date.month, date.day);
  return { year: ec.year, month: ec.month, day: ec.day };
}

export function formatGregorianIsoDate(date: GregorianDateValue): string {
  return `${date.year}-${pad2(date.month)}-${pad2(date.day)}`;
}

export function formatEthiopianDate(
  date: EthiopianDateValue,
  lang: 'amharic' | 'english' = 'amharic',
): string {
  const meta = getEthiopianMonthMetadata(date.month);
  const monthLabel = lang === 'amharic' ? meta.amharic : meta.english;
  return `${monthLabel} ${date.day}, ${date.year}`;
}

/**
 * Calculates the monthly Zikr Tera date according to Section 5 of PROJECT_SPEC.md:
 * - Standard months only: Meskerem (1) through Nehase (12). Pagume (13) has 5-6 days and is excluded.
 * - Reference day: 17th of the Ethiopian month.
 * - Scheduled day: the first Sunday falling on or after the 17th (days 17..23).
 */
export function calculateZikrTeraDate(
  ethiopianYear: number,
  ethiopianMonth: number,
): ZikrTeraScheduleResult {
  if (!Number.isInteger(ethiopianYear) || ethiopianYear < 1900 || ethiopianYear > 2200) {
    throw new RangeError(
      `Invalid Ethiopian year: ${ethiopianYear}. Must be an integer between 1900 and 2200.`,
    );
  }
  if (!Number.isInteger(ethiopianMonth) || ethiopianMonth < 1 || ethiopianMonth > 12) {
    throw new RangeError(
      `Invalid Ethiopian month for Zikr Tera: ${ethiopianMonth}. Monthly Zikr Tera only runs for months 1 (Meskerem) through 12 (Nehase).`,
    );
  }

  const monthMeta = getEthiopianMonthMetadata(ethiopianMonth);
  const referenceDate = new Kenat({
    year: ethiopianYear,
    month: ethiopianMonth,
    day: ZIKR_TERA_REFERENCE_DAY,
  });

  // Kenat.weekday(): 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  const referenceWeekday = referenceDate.weekday();
  const offsetDays = (7 - referenceWeekday) % 7;
  const scheduledDay = ZIKR_TERA_REFERENCE_DAY + offsetDays;

  const scheduledEthiopianDate: EthiopianDateValue = {
    year: ethiopianYear,
    month: ethiopianMonth,
    day: scheduledDay,
  };

  const scheduledKenat = new Kenat(scheduledEthiopianDate);
  const scheduledGregorianDate = scheduledKenat.getGregorian();

  // Cross-verify against JS UTC weekday so Sunday invariant is guaranteed
  const utcDayOfWeek = new Date(
    Date.UTC(
      scheduledGregorianDate.year,
      scheduledGregorianDate.month - 1,
      scheduledGregorianDate.day,
    ),
  ).getUTCDay();

  if (utcDayOfWeek !== 0) {
    throw new Error(
      `Calendar invariant failed: scheduled date ${formatGregorianIsoDate(scheduledGregorianDate)} is not Sunday (got weekday ${utcDayOfWeek}).`,
    );
  }

  return {
    ethiopianYear,
    ethiopianMonth,
    ethiopianMonthNameEn: monthMeta.english,
    ethiopianMonthNameAm: monthMeta.amharic,
    referenceDay: ZIKR_TERA_REFERENCE_DAY,
    referenceWeekday,
    offsetDays,
    scheduledEthiopianDate,
    scheduledGregorianDate,
    gregorianIsoDate: formatGregorianIsoDate(scheduledGregorianDate),
    formattedEthiopianAm: formatEthiopianDate(scheduledEthiopianDate, 'amharic'),
    formattedEthiopianEn: formatEthiopianDate(scheduledEthiopianDate, 'english'),
    isEthiopianLeapYear: isEthiopianLeapYear(ethiopianYear),
  };
}

/**
 * Generates all 12 monthly Zikr Tera schedules (Meskerem..Nehase) for a given Ethiopian year.
 */
export function generateYearlyZikrTeraSchedule(
  ethiopianYear: number,
): ZikrTeraScheduleResult[] {
  const schedules: ZikrTeraScheduleResult[] = [];
  for (let month = 1; month <= 12; month += 1) {
    schedules.push(calculateZikrTeraDate(ethiopianYear, month));
  }
  return schedules;
}

import Kenat, {
  FastingKeys,
  MonthGrid,
  getBahireHasab,
  getFastingInfo,
  getFastingPeriod,
  getHolidaysInMonth,
  toEC,
  toGC,
  toGeez,
} from 'kenat';
import type { EthiopianDateValue, GregorianDateValue } from '../types/domain.js';
import type { UiLanguage } from '../utils/i18nFormatters.js';
import {
  ETHIOPIAN_MONTHS,
  formatGregorianIsoDate,
  getEthiopianMonthDays,
  getEthiopianMonthMetadata,
  isEthiopianLeapYear,
} from './zikrTera.js';
import {
  ETHIOPIAN_WEEKDAYS,
  getCurrentEthiopianDateInAddisAbaba,
  getMonthlyCommemoration,
  type MonthlyCommemorationEntry,
} from './dailyLiturgical.js';

export interface EthiopianDateFormatOptions {
  useGeez?: boolean;
  includeWeekday?: boolean;
  monthOnly?: boolean;
}

export interface OrthodoxFeastBadge {
  key: string;
  labelAm: string;
  labelEn: string;
  kind: 'patron' | 'cathedral' | 'feast' | 'movable' | 'saint';
  descriptionAm?: string;
  descriptionEn?: string;
}

export interface OrthodoxFastingStatus {
  key: string;
  labelAm: string;
  labelEn: string;
  isWeeklyFast: boolean;
}

export interface EthiopianCalendarCellData {
  ethiopianYear: number;
  ethiopianMonth: number;
  ethiopianDay: number;
  geezDay: string;
  gregorianDate: GregorianDateValue;
  gregorianIsoDate: string;
  gregorianShortEn: string;
  gregorianShortAm: string;
  weekday: number;
  weekdayNameAm: string;
  weekdayNameEn: string;
  isToday: boolean;
  commemoration: MonthlyCommemorationEntry;
  feasts: OrthodoxFeastBadge[];
  fasting: OrthodoxFastingStatus | null;
}

export interface EthiopianCalendarGridResult {
  ethiopianYear: number;
  ethiopianMonth: number;
  monthNameAm: string;
  monthNameEn: string;
  geezYear: string;
  daysInMonth: number;
  isLeapYear: boolean;
  headers: string[];
  /** Null items represent leading padding cells before day 1 (Monday-first grid). */
  cells: Array<EthiopianCalendarCellData | null>;
}

export interface BahireHasabYearSummary {
  ethiopianYear: number;
  geezYear: string;
  ameteAlem: number;
  evangelistNameAm: string;
  evangelistNameEn: string;
  newYearDayNameAm: string;
  newYearDayNameEn: string;
  isLeapYear: boolean;
  movableFeasts: Array<{
    key: string;
    nameAm: string;
    nameEn: string;
    ethiopian: EthiopianDateValue;
    gregorianIsoDate: string;
  }>;
}

const EVANGELIST_EN_BY_REMAINDER: Record<number, string> = {
  0: 'John',
  1: 'Matthew',
  2: 'Mark',
  3: 'Luke',
};

const EVANGELIST_AM_BY_REMAINDER: Record<number, string> = {
  0: 'ዮሐንስ',
  1: 'ማቴዎስ',
  2: 'ማርቆስ',
  3: 'ሉቃስ',
};

const MOVABLE_FEAST_ORDER = [
  'nineveh',
  'abiyTsome',
  'debreZeit',
  'hosanna',
  'siklet',
  'fasika',
  'rikbeKahnat',
  'erget',
  'paraclete',
  'tsomeHawaryat',
  'tsomeDihnet',
] as const;

const PAGUME_COMMEMORATIONS: Record<number, MonthlyCommemorationEntry> = {
  1: {
    day: 1,
    amharic: 'ጳጉሜን ፩ — የቅዱስ ዮሐንስ መጥምቅ ቅድመ በዓል እና የንስሐ ቀን',
    english: 'Pagume 1 — Day of Repentance & Renewal',
    isPatronSaint: false,
  },
  2: {
    day: 2,
    amharic: 'ጳጉሜን ፪ — ጻድቁ አቡነ ተክለ ሃይማኖት (መታሰቢያ)',
    english: 'Pagume 2 — Commemoration of Righteous Saints',
    isPatronSaint: false,
  },
  3: {
    day: 3,
    amharic: 'ጳጉሜን ፫ — በዓለ ቅዱስ ሩፋኤል ሊቀ መላእክት',
    english: 'Pagume 3 — Annual Feast of Archangel Saint Raphael',
    isPatronSaint: false,
  },
  4: {
    day: 4,
    amharic: 'ጳጉሜን ፬ — የቅዱሳን ነቢያትና ሐዋርያት መታሰቢያ',
    english: 'Pagume 4 — Commemoration of the Holy Prophets & Apostles',
    isPatronSaint: false,
  },
  5: {
    day: 5,
    amharic: 'ጳጉሜን ፭ — ዕለተ ምጽአት እና የዘመን መሸጋገሪያ ጸሎት',
    english: 'Pagume 5 — Vigil of the New Year & Second Coming',
    isPatronSaint: false,
  },
  6: {
    day: 6,
    amharic: 'ጳጉሜን ፮ — የቅድስት ሥላሴ እና የዘመን መለወጫ ዋዜማ',
    english: 'Pagume 6 — Leap Year Eve of Enkutatash',
    isPatronSaint: false,
  },
};

const FASTING_PERIOD_KEYS = [
  FastingKeys.NINEVEH,
  FastingKeys.ABIY_TSOME,
  FastingKeys.TSOME_HAWARYAT,
  FastingKeys.FILSETA,
  FastingKeys.TSOME_NEBIYAT,
] as const;

const GREGORIAN_MONTHS_SHORT_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function toLinearEcDay(d: EthiopianDateValue): number {
  return d.year * 400 + d.month * 31 + d.day;
}

function isWithinEcRange(
  date: EthiopianDateValue,
  start: EthiopianDateValue,
  end: EthiopianDateValue,
): boolean {
  const val = toLinearEcDay(date);
  return val >= toLinearEcDay(start) && val <= toLinearEcDay(end);
}

/**
 * Formats an Ethiopian date cleanly in strictly isolated Amharic (default) or English.
 */
export function formatEthiopianDateLocalized(
  date: EthiopianDateValue,
  lang: UiLanguage = 'am',
  options: EthiopianDateFormatOptions = {},
): string {
  const { useGeez = false, includeWeekday = false, monthOnly = false } = options;
  const monthMeta = getEthiopianMonthMetadata(date.month);
  const monthName = lang === 'am' ? monthMeta.amharic : monthMeta.english;

  const yearStr =
    lang === 'am' && useGeez ? toGeez(date.year) : String(date.year);
  const dayStr =
    lang === 'am' && useGeez ? toGeez(date.day) : String(date.day);

  if (monthOnly) {
    return lang === 'am'
      ? `${monthName} ${yearStr} ዓ.ም.`
      : `${monthName} ${yearStr} E.C.`;
  }

  let base =
    lang === 'am'
      ? `${monthName} ${dayStr} ${yearStr} ዓ.ም.`
      : `${monthName} ${dayStr}, ${yearStr} E.C.`;

  if (includeWeekday) {
    const weekday = new Kenat({
      year: date.year,
      month: date.month,
      day: date.day,
    }).weekday();
    const weekdayMeta = ETHIOPIAN_WEEKDAYS[weekday] ?? ETHIOPIAN_WEEKDAYS[0]!;
    base =
      lang === 'am'
        ? `${weekdayMeta.amharic}፣ ${base}`
        : `${weekdayMeta.english}, ${base}`;
  }

  return base;
}

/**
 * Validates Ethiopian Y/M/D (including Pagume 5/6 leap-year rules) and returns
 * Gregorian ISO date string (`YYYY-MM-DD`) and safe midday UTC ISO timestamp.
 */
export function ethiopianPartsToIso(
  year: number,
  month: number,
  day: number,
): { gregorianIsoDate: string; isoTimestamp: string } {
  const maxDays = getEthiopianMonthDays(year, month);
  if (!Number.isInteger(day) || day < 1 || day > maxDays) {
    throw new RangeError(
      `Invalid Ethiopian day ${day} for ${year}-${month} (valid: 1..${maxDays}).`,
    );
  }
  const gc = toGC(year, month, day);
  const gregorianIsoDate = formatGregorianIsoDate(gc);
  return {
    gregorianIsoDate,
    isoTimestamp: `${gregorianIsoDate}T09:00:00.000Z`,
  };
}

/**
 * Converts a Gregorian `Date` or ISO date/datetime string into an Ethiopian date
 * using the `Africa/Addis_Ababa` calendar day when an ISO timestamp includes time.
 */
export function isoStringToEthiopianDate(
  isoInput: string | Date,
): EthiopianDateValue | null {
  if (typeof isoInput === 'string') {
    const trimmed = isoInput.trim();
    if (!trimmed) return null;

    // Plain YYYY-MM-DD date string -> direct Gregorian conversion without TZ drift
    const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (dateOnlyMatch) {
      const ec = toEC(
        Number(dateOnlyMatch[1]),
        Number(dateOnlyMatch[2]),
        Number(dateOnlyMatch[3]),
      );
      return { year: ec.year, month: ec.month, day: ec.day };
    }

    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return null;
    const ec = getCurrentEthiopianDateInAddisAbaba(parsed);
    return { year: ec.year, month: ec.month, day: ec.day };
  }

  if (Number.isNaN(isoInput.getTime())) return null;
  const ec = getCurrentEthiopianDateInAddisAbaba(isoInput);
  return { year: ec.year, month: ec.month, day: ec.day };
}

/**
 * Formats a Gregorian ISO date/datetime string as a localized Ethiopian date.
 */
export function formatIsoToEthiopian(
  isoInput: string | Date | null | undefined,
  lang: UiLanguage = 'am',
  options: EthiopianDateFormatOptions = {},
): string {
  if (!isoInput) return '—';
  const ec = isoStringToEthiopianDate(isoInput);
  if (!ec) return typeof isoInput === 'string' ? isoInput : '—';
  return formatEthiopianDateLocalized(ec, lang, options);
}

export function getCommemorationForMonthDay(
  month: number,
  day: number,
): MonthlyCommemorationEntry {
  if (month === 13) {
    return (
      PAGUME_COMMEMORATIONS[day] ?? {
        day,
        amharic: 'ጳጉሜን — የበረከትና የንስሐ ቀን',
        english: 'Pagume — Day of Blessing & Renewal',
        isPatronSaint: false,
      }
    );
  }
  return getMonthlyCommemoration(day);
}

/**
 * Returns active Orthodox fasting status for a given Ethiopian date using Bahire Hasab periods.
 */
export function getOrthodoxFastingForDate(
  year: number,
  month: number,
  day: number,
): OrthodoxFastingStatus | null {
  const date: EthiopianDateValue = { year, month, day };

  for (const fastKey of FASTING_PERIOD_KEYS) {
    try {
      const period = getFastingPeriod(fastKey, year);
      if (period && isWithinEcRange(date, period.start, period.end)) {
        const amInfo = getFastingInfo(fastKey, year, { lang: 'amharic' });
        const enInfo = getFastingInfo(fastKey, year, { lang: 'english' });
        return {
          key: fastKey,
          labelAm: amInfo?.name ?? 'ጾም',
          labelEn: enInfo?.name ?? 'Fast',
          isWeeklyFast: false,
        };
      }
    } catch {
      // Ignore year boundary calculation errors
    }
  }

  // Tsom Nebiyat starts in Hidar of year Y and ends Tahsas 28 of year Y, already covered above.
  // Check Wednesday & Friday weekly fast (Tsome Dihenet) outside the 50-day Eastertide (Fasika..Paraclete)
  const weekday = new Kenat({ year, month, day }).weekday();
  if (weekday === 3 || weekday === 5) {
    let inEastertide = false;
    try {
      const bh = getBahireHasab(year);
      const fasika = bh.movableFeasts.fasika?.ethiopian;
      const paraclete = bh.movableFeasts.paraclete?.ethiopian;
      if (fasika && paraclete && isWithinEcRange(date, fasika, paraclete)) {
        inEastertide = true;
      }
    } catch {
      inEastertide = false;
    }

    if (!inEastertide) {
      return {
        key: FastingKeys.TSOME_DIHENET,
        labelAm: 'ጾመ ድኅነት (ረቡዕ/ዓርብ)',
        labelEn: 'Fast of Salvation (Wed/Fri)',
        isWeeklyFast: true,
      };
    }
  }

  return null;
}

/**
 * Computes annual Bahire Hasab feasts and evangelist metadata for a given Ethiopian year.
 */
export function getBahireHasabSummary(
  ethiopianYear: number,
): BahireHasabYearSummary {
  const bhAm = getBahireHasab(ethiopianYear, { lang: 'amharic' });
  const bhEn = getBahireHasab(ethiopianYear, { lang: 'english' });

  const weekdayAm = bhAm.newYear.dayName;
  const matchedWeekday = ETHIOPIAN_WEEKDAYS.find((w) => w.amharic === weekdayAm);

  const movableFeasts = MOVABLE_FEAST_ORDER.map((key) => {
    const amEntry = bhAm.movableFeasts[key];
    const enEntry = bhEn.movableFeasts[key];
    if (!amEntry) return null;
    const gc = toGC(
      amEntry.ethiopian.year,
      amEntry.ethiopian.month,
      amEntry.ethiopian.day,
    );
    return {
      key,
      nameAm: amEntry.name ?? key,
      nameEn: enEntry?.name ?? key,
      ethiopian: amEntry.ethiopian,
      gregorianIsoDate: formatGregorianIsoDate(gc),
    };
  }).filter((item): item is NonNullable<typeof item> => item !== null);

  return {
    ethiopianYear,
    geezYear: toGeez(ethiopianYear),
    ameteAlem: bhAm.ameteAlem,
    evangelistNameAm:
      EVANGELIST_AM_BY_REMAINDER[bhAm.evangelist.remainder] ?? bhAm.evangelist.name,
    evangelistNameEn:
      EVANGELIST_EN_BY_REMAINDER[bhAm.evangelist.remainder] ?? bhEn.evangelist.name,
    newYearDayNameAm: weekdayAm,
    newYearDayNameEn: matchedWeekday?.english ?? bhEn.newYear.dayName,
    isLeapYear: isEthiopianLeapYear(ethiopianYear),
    movableFeasts,
  };
}

/**
 * Returns Orthodox Christian feasts and Mahbere/Cathedral commemorations for an Ethiopian date.
 */
export function getOrthodoxDayFeasts(
  year: number,
  month: number,
  day: number,
  kenatAmHolidays?: Map<number, Array<{ key: string; name?: string; description?: string; tags: string[]; movable?: boolean }>>,
  kenatEnHolidays?: Map<number, Array<{ key: string; name?: string; description?: string; tags: string[]; movable?: boolean }>>,
): OrthodoxFeastBadge[] {
  const badges: OrthodoxFeastBadge[] = [];

  // Patron Saint of Mahbere Estifanos (Monthly 17th + Tir 1 annual feast)
  if (day === 17 || (month === 5 && day === 1)) {
    badges.push({
      key: 'st-stephen',
      labelAm: month === 5 && day === 1 ? 'በዓለ ቅዱስ እስጢፋኖስ (ጥር ፩)' : 'ቅዱስ እስጢፋኖስ',
      labelEn: month === 5 && day === 1 ? 'Feast of St. Stephen (Tir 1)' : 'St. Stephen',
      kind: 'patron',
      descriptionAm: 'የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ ቀዳሜ ሰማዕት መታሰቢያ',
      descriptionEn: 'Commemoration of Liqe Deacons Saint Stephen the Protomartyr',
    });
  }

  // Cathedral Patron (Medhanealem 27th every month, and annual Megabit 27 / Tikimt 27)
  if (day === 27) {
    badges.push({
      key: 'medhanealem',
      labelAm: 'መድኃኔዓለም',
      labelEn: 'Medhanealem',
      kind: 'cathedral',
      descriptionAm: 'የአርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል ጠባቂ በዓል',
      descriptionEn: 'Patron Feast of Arba Minch Debre Mehret Medhanealem Cathedral',
    });
  }

  // Prominent monthly Orthodox saints requested across standard Ethiopian calendars
  if (month <= 12) {
    if (day === 12) {
      badges.push({
        key: 'st-michael',
        labelAm: 'ቅዱስ ሚካኤል',
        labelEn: 'St. Michael',
        kind: 'saint',
      });
    } else if (day === 19) {
      badges.push({
        key: 'st-gabriel',
        labelAm: 'ቅዱስ ገብርኤል',
        labelEn: 'St. Gabriel',
        kind: 'saint',
      });
    } else if (day === 21) {
      badges.push({
        key: 'st-mary',
        labelAm: 'ቅድስት ማርያም',
        labelEn: 'St. Mary',
        kind: 'saint',
      });
    } else if (day === 29) {
      badges.push({
        key: 'beale-wold',
        labelAm: 'በዓለ ወልድ',
        labelEn: 'Beale Wold',
        kind: 'saint',
      });
    }
  }

  const amList = kenatAmHolidays?.get(day) ?? [];
  const enList = kenatEnHolidays?.get(day) ?? [];

  for (let i = 0; i < amList.length; i += 1) {
    const hAm = amList[i]!;
    if (hAm.tags.includes('muslim')) continue;
    const hEn = enList.find((e) => e.key === hAm.key);
    if (badges.some((b) => b.key === hAm.key)) continue;

    badges.push({
      key: hAm.key,
      labelAm: hAm.name ?? hAm.key,
      labelEn: hEn?.name ?? hAm.name ?? hAm.key,
      kind: hAm.movable ? 'movable' : 'feast',
      descriptionAm: hAm.description,
      descriptionEn: hEn?.description,
    });
  }

  return badges;
}

/**
 * Generates a full 13-month-compatible Monday-start calendar grid using Kenat,
 * enriched with Addis Ababa "Today" highlighting, Orthodox feasts, and fasts.
 */
export function generateEthiopianMonthGrid(
  ethiopianYear: number,
  ethiopianMonth: number,
  lang: UiLanguage = 'am',
  referenceNow: Date = new Date(),
): EthiopianCalendarGridResult {
  const monthMeta = getEthiopianMonthMetadata(ethiopianMonth);
  const daysInMonth = getEthiopianMonthDays(ethiopianYear, ethiopianMonth);
  const todayEc = getCurrentEthiopianDateInAddisAbaba(referenceNow);

  const grid = MonthGrid.create({
    year: ethiopianYear,
    month: ethiopianMonth,
    weekStart: 1,
    useGeez: false,
    weekdayLang: lang === 'en' ? 'english' : 'amharic',
    mode: 'christian',
  });

  const amHolidaysList = getHolidaysInMonth(ethiopianYear, ethiopianMonth, {
    lang: 'amharic',
  });
  const enHolidaysList = getHolidaysInMonth(ethiopianYear, ethiopianMonth, {
    lang: 'english',
  });

  const amHolidaysByDay = new Map<number, typeof amHolidaysList>();
  for (const h of amHolidaysList) {
    const arr = amHolidaysByDay.get(h.ethiopian.day) ?? [];
    arr.push(h);
    amHolidaysByDay.set(h.ethiopian.day, arr);
  }

  const enHolidaysByDay = new Map<number, typeof enHolidaysList>();
  for (const h of enHolidaysList) {
    const arr = enHolidaysByDay.get(h.ethiopian.day) ?? [];
    arr.push(h);
    enHolidaysByDay.set(h.ethiopian.day, arr);
  }

  const cells: Array<EthiopianCalendarCellData | null> = grid.days.map((raw) => {
    if (!raw) return null;
    const ethDay = Number(raw.ethiopian.day);
    const gcDate: GregorianDateValue = {
      year: raw.gregorian.year,
      month: raw.gregorian.month,
      day: raw.gregorian.day,
    };
    const weekdayMeta = ETHIOPIAN_WEEKDAYS[raw.weekday] ?? ETHIOPIAN_WEEKDAYS[0]!;
    const gregorianShortEn = `${GREGORIAN_MONTHS_SHORT_EN[gcDate.month - 1] ?? ''} ${gcDate.day}`;
    const gregorianShortAm = `${gcDate.day}/${gcDate.month}`;

    return {
      ethiopianYear,
      ethiopianMonth,
      ethiopianDay: ethDay,
      geezDay: toGeez(ethDay),
      gregorianDate: gcDate,
      gregorianIsoDate: formatGregorianIsoDate(gcDate),
      gregorianShortEn,
      gregorianShortAm,
      weekday: raw.weekday,
      weekdayNameAm: weekdayMeta.amharic,
      weekdayNameEn: weekdayMeta.english,
      isToday:
        todayEc.year === ethiopianYear &&
        todayEc.month === ethiopianMonth &&
        todayEc.day === ethDay,
      commemoration: getCommemorationForMonthDay(ethiopianMonth, ethDay),
      feasts: getOrthodoxDayFeasts(
        ethiopianYear,
        ethiopianMonth,
        ethDay,
        amHolidaysByDay,
        enHolidaysByDay,
      ),
      fasting: getOrthodoxFastingForDate(ethiopianYear, ethiopianMonth, ethDay),
    };
  });

  return {
    ethiopianYear,
    ethiopianMonth,
    monthNameAm: monthMeta.amharic,
    monthNameEn: monthMeta.english,
    geezYear: toGeez(ethiopianYear),
    daysInMonth,
    isLeapYear: isEthiopianLeapYear(ethiopianYear),
    headers: grid.headers,
    cells,
  };
}

export { ETHIOPIAN_MONTHS, toGeez };

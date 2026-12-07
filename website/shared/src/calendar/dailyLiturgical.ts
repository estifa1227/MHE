import Kenat, { toEC, toGC, toGeez } from 'kenat';
import {
  ETHIOPIAN_MONTHS,
  getEthiopianMonthDays,
  getEthiopianMonthMetadata,
} from './zikrTera.js';

export interface MonthlyCommemorationEntry {
  day: number;
  amharic: string;
  english: string;
  isPatronSaint: boolean;
}

export const ETHIOPIAN_WEEKDAYS: readonly {
  weekday: number;
  amharic: string;
  english: string;
}[] = [
  { weekday: 0, amharic: 'እሑድ', english: 'Sunday' },
  { weekday: 1, amharic: 'ሰኞ', english: 'Monday' },
  { weekday: 2, amharic: 'ማክሰኞ', english: 'Tuesday' },
  { weekday: 3, amharic: 'ረቡዕ', english: 'Wednesday' },
  { weekday: 4, amharic: 'ሐሙስ', english: 'Thursday' },
  { weekday: 5, amharic: 'ዓርብ', english: 'Friday' },
  { weekday: 6, amharic: 'ቅዳሜ', english: 'Saturday' },
] as const;

/**
 * Standard 30 Ethiopian Orthodox monthly commemorations (የወሩ በዓላት / የቀኑ መታሰቢያ).
 * Day 17 honors Liqe Deacons Saint Stephen (ሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ).
 */
export const ETHIOPIAN_MONTHLY_COMMEMORATIONS: readonly MonthlyCommemorationEntry[] =
  [
    {
      day: 1,
      amharic: 'ልደታ ለማርያም፣ ቅዱስ ኤልያስ ነቢይ እና ቅዱስ በርተሎሜዎስ',
      english: 'Nativity of Saint Mary (Lideta), Prophet Elijah & St. Bartholomew',
      isPatronSaint: false,
    },
    {
      day: 2,
      amharic: 'ቅዱስ ታዴዎስ ሐዋርያ እና ጻድቁ ኢዮብ',
      english: 'St. Thaddeus the Apostle & Righteous Job',
      isPatronSaint: false,
    },
    {
      day: 3,
      amharic: 'በዓታ ለማርያም (መግቢያዋ) እና ቅዱስ ፊልጶስ',
      english: 'Presentation of the Virgin Mary (Baeta) & St. Philip',
      isPatronSaint: false,
    },
    {
      day: 4,
      amharic: 'ቅዱስ ዮሐንስ ወልደ ነጐድጓድ ወንጌላዊ',
      english: 'St. John the Evangelist (Son of Thunder)',
      isPatronSaint: false,
    },
    {
      day: 5,
      amharic: 'ቅዱሳን ጴጥሮስ ወጳውሎስ እና አቡነ ገብረ መንፈስ ቅዱስ',
      english: 'Sts. Peter & Paul and Abune Gebre Menfes Kidus',
      isPatronSaint: false,
    },
    {
      day: 6,
      amharic: 'ደብረ ቁስቋም ማርያም እና ቅድስት አርሴማ ሰማዕት',
      english: 'Our Lady of Qusquam & St. Arsema the Martyr',
      isPatronSaint: false,
    },
    {
      day: 7,
      amharic: 'ቅድስት ሥላሴ (አጋዕዝተ ዓለም ሥላሴ)',
      english: 'The Holy Trinity (Kidist Selassie)',
      isPatronSaint: false,
    },
    {
      day: 8,
      amharic: 'አባ ኪሮስ እና አርባዕቱ እንስሳ (4ቱ የሰማይ እንስሳ)',
      english: 'Abba Kiros & the Four Living Creatures',
      isPatronSaint: false,
    },
    {
      day: 9,
      amharic: 'ቅዱስ ቶማስ ሐዋርያ እና ሠለስቱ ምዕት (318ቱ ሊቃውንት)',
      english: 'St. Thomas the Apostle & the 318 Fathers of Nicaea',
      isPatronSaint: false,
    },
    {
      day: 10,
      amharic: 'ቅዱስ መስቀል (ብርሃነ መስቀሉ)',
      english: 'Commemoration of the Holy Cross',
      isPatronSaint: false,
    },
    {
      day: 11,
      amharic: 'ቅድስት ሐና እና ቅዱስ ፋሲለደስ ሰማዕት',
      english: 'St. Hannah & St. Fasilides the Martyr',
      isPatronSaint: false,
    },
    {
      day: 12,
      amharic: 'ቅዱስ ሚካኤል ሊቀ መላእክት',
      english: 'Archangel Saint Michael',
      isPatronSaint: false,
    },
    {
      day: 13,
      amharic: 'እግዚአብሔር አብ እና ቅዱስ ሩፋኤል ሊቀ መላእክት',
      english: 'God the Father & Archangel Saint Raphael',
      isPatronSaint: false,
    },
    {
      day: 14,
      amharic: 'አቡነ አረጋዊ (ዘሚካኤል) እና አባ ገብረ ክርስቶስ',
      english: 'Abune Aregawi & Abba Gebre Kristos',
      isPatronSaint: false,
    },
    {
      day: 15,
      amharic: 'ቅዱስ ቂርቆስ እና እናቱ ቅድስት እየሉጣ',
      english: 'St. Cyriacus (Kirkos) & St. Julitta (Iyeluta)',
      isPatronSaint: false,
    },
    {
      day: 16,
      amharic: 'እመቤታችን ኪዳነ ምሕረት',
      english: 'Our Lady Covenant of Mercy (Kidane Mihret)',
      isPatronSaint: false,
    },
    {
      day: 17,
      amharic: 'ሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ ቀዳሜ ሰማዕት (የማኅበራችን ጠባቂ ቅዱስ)',
      english: 'Liqe Deacons Saint Stephen the Protomartyr (Patron Saint of Our Mahbere)',
      isPatronSaint: true,
    },
    {
      day: 18,
      amharic: 'ቅዱስ ፊልጶስ ዲያቆን እና አቡነ ኤዎስጣቴዎስ',
      english: 'St. Philip the Deacon & Abune Ewostatewos',
      isPatronSaint: false,
    },
    {
      day: 19,
      amharic: 'ቅዱስ ገብርኤል ሊቀ መላእክት',
      english: 'Archangel Saint Gabriel',
      isPatronSaint: false,
    },
    {
      day: 20,
      amharic: 'ሕንፀተ ቤተ ክርስቲያን እና ቅዱስ ሐጌ ነቢይ',
      english: 'Consecration of the Church & Prophet Haggai',
      isPatronSaint: false,
    },
    {
      day: 21,
      amharic: 'እመቤታችን ቅድስት ድንግል ማርያም (በዓለ ማርያም)',
      english: 'Our Holy Mother Virgin Mary',
      isPatronSaint: false,
    },
    {
      day: 22,
      amharic: 'ቅዱስ ዑራኤል ሊቀ መላእክት እና ቅዱስ ደቅስዮስ',
      english: 'Archangel Saint Uriel & St. Dexius',
      isPatronSaint: false,
    },
    {
      day: 23,
      amharic: 'ቅዱስ ጊዮርጊስ ሊቀ ሰማዕታት',
      english: 'Saint George (Kidus Giorgis) the Martyr',
      isPatronSaint: false,
    },
    {
      day: 24,
      amharic: 'አቡነ ተክለ ሃይማኖት እና ፳፬ቱ ካህናተ ሰማይ',
      english: 'Abune Tekle Haymanot & the 24 Heavenly Priests',
      isPatronSaint: false,
    },
    {
      day: 25,
      amharic: 'ቅዱስ መርቆሬዎስ ሰማዕት',
      english: 'St. Mercurius (Merkorewos) the Martyr',
      isPatronSaint: false,
    },
    {
      day: 26,
      amharic: 'ቅዱስ ሆሴዕ ነቢይ እና ቅዱስ ቶማስ ዘህንድ',
      english: 'Prophet Hosea & St. Thomas of India',
      isPatronSaint: false,
    },
    {
      day: 27,
      amharic: 'መድኃኔዓለም ክርስቶስ (የካቴድራላችን ጠባቂ በዓል)',
      english: 'Savior of the World — Medhanealem (Our Cathedral Patron Feast)',
      isPatronSaint: false,
    },
    {
      day: 28,
      amharic: 'በዓለ አማኑኤል',
      english: 'Feast of Emmanuel (Amanuel)',
      isPatronSaint: false,
    },
    {
      day: 29,
      amharic: 'በዓለ ወልድ (በዓለ እግዚአብሔር ወልድ)',
      english: 'Feast of God the Son (Beale Wold)',
      isPatronSaint: false,
    },
    {
      day: 30,
      amharic: 'ቅዱስ ማርቆስ ወንጌላዊ',
      english: 'St. Mark the Evangelist',
      isPatronSaint: false,
    },
  ] as const;

export function getMonthlyCommemoration(day: number): MonthlyCommemorationEntry {
  const found = ETHIOPIAN_MONTHLY_COMMEMORATIONS.find((c) => c.day === day);
  if (!found) {
    throw new RangeError(`Invalid Ethiopian day ${day} for commemoration (1..30).`);
  }
  return found;
}

export interface EthiopianCalendarDayInfo {
  ethiopianYear: number;
  ethiopianMonth: number;
  ethiopianDay: number;
  monthNameEn: string;
  monthNameAm: string;
  geezDay: string;
  geezYear: string;
  formattedGeezAm: string;
  formattedNumericAm: string;
  formattedEn: string;
  weekday: number;
  weekdayNameAm: string;
  weekdayNameEn: string;
  gregorianIsoDate: string;
  isPatronSaintDay: boolean;
  defaultCommemoration: MonthlyCommemorationEntry;
}

/**
 * Resolves the current Gregorian calendar date in Africa/Addis_Ababa timezone
 * and converts it to the exact Ethiopian calendar date.
 */
export function getCurrentEthiopianDateInAddisAbaba(
  now: Date = new Date(),
): { year: number; month: number; day: number; gregorianIsoDate: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Addis_Ababa',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const gYear = Number(parts.find((p) => p.type === 'year')?.value);
  const gMonth = Number(parts.find((p) => p.type === 'month')?.value);
  const gDay = Number(parts.find((p) => p.type === 'day')?.value);

  const ec = toEC(gYear, gMonth, gDay);
  const gregorianIsoDate = `${gYear}-${String(gMonth).padStart(2, '0')}-${String(gDay).padStart(2, '0')}`;

  return {
    year: ec.year,
    month: ec.month,
    day: ec.day,
    gregorianIsoDate,
  };
}

export function getEthiopianCalendarDayInfo(
  ethiopianYear: number,
  ethiopianMonth: number,
  ethiopianDay: number,
): EthiopianCalendarDayInfo {
  const maxDays = getEthiopianMonthDays(ethiopianYear, ethiopianMonth);
  if (
    !Number.isInteger(ethiopianDay) ||
    ethiopianDay < 1 ||
    ethiopianDay > maxDays
  ) {
    throw new RangeError(
      `Invalid Ethiopian day ${ethiopianDay} for ${ethiopianYear}-${ethiopianMonth} (valid: 1..${maxDays}).`,
    );
  }

  const monthMeta = getEthiopianMonthMetadata(ethiopianMonth);
  const kenat = new Kenat({
    year: ethiopianYear,
    month: ethiopianMonth,
    day: ethiopianDay,
  });
  const weekday = kenat.weekday();
  const weekdayMeta = ETHIOPIAN_WEEKDAYS[weekday] ?? ETHIOPIAN_WEEKDAYS[0]!;
  const gc = toGC(ethiopianYear, ethiopianMonth, ethiopianDay);
  const gregorianIsoDate = `${gc.year}-${String(gc.month).padStart(2, '0')}-${String(gc.day).padStart(2, '0')}`;
  const geezDay = toGeez(ethiopianDay);
  const geezYear = toGeez(ethiopianYear);

  return {
    ethiopianYear,
    ethiopianMonth,
    ethiopianDay,
    monthNameEn: monthMeta.english,
    monthNameAm: monthMeta.amharic,
    geezDay,
    geezYear,
    formattedGeezAm: `${monthMeta.amharic} ${geezDay} ${geezYear} ዓ.ም.`,
    formattedNumericAm: `${monthMeta.amharic} ${ethiopianDay} ${ethiopianYear} ዓ.ም.`,
    formattedEn: `${monthMeta.english} ${ethiopianDay}, ${ethiopianYear} E.C.`,
    weekday,
    weekdayNameAm: weekdayMeta.amharic,
    weekdayNameEn: weekdayMeta.english,
    gregorianIsoDate,
    isPatronSaintDay: ethiopianDay === 17,
    defaultCommemoration: getMonthlyCommemoration(ethiopianDay),
  };
}

export function getTodayLiturgicalDayInfo(
  now: Date = new Date(),
): EthiopianCalendarDayInfo {
  const todayEc = getCurrentEthiopianDateInAddisAbaba(now);
  return getEthiopianCalendarDayInfo(todayEc.year, todayEc.month, todayEc.day);
}

export { ETHIOPIAN_MONTHS };

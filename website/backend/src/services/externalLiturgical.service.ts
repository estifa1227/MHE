import { toGeez } from '@mahbere/shared';

export interface ExternalLiturgicalData {
  commemorationAmharic: string;
  fastingPeriodAmharic: string;
  fastingPeriodEnglish: string;
  misbakGeEz: string;
  misbakAmharic: string;
  synaxariumTitle: string;
  synaxariumSummary: string;
}

export interface FetchExternalLiturgicalOptions {
  year: number;
  month: number;
  day: number;
  isToday: boolean;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
  apiBaseUrl?: string;
}

const DEFAULT_EOTC_API_BASE = 'https://eotcdev-api.natinael-96.workers.dev';
const RAW_EOTC_DATA_BASE =
  'https://raw.githubusercontent.com/natinael96/EOTCDevAPI/master/data';
const DEFAULT_TIMEOUT_MS = 5000;
const DAY_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const MONTH_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_DAY_CACHE_ENTRIES = 400;

const GITSAWE_MONTH_FILES: Record<number, string> = {
  1: '01-meskerem.json',
  2: '02-tikimt.json',
  3: '03-hidar.json',
  4: '04-tahsas.json',
  5: '05-tir.json',
  6: '06-yekatit.json',
  7: '07-megabit.json',
  8: '08-miyazya.json',
  9: '09-ginbot.json',
  10: '10-sene.json',
  11: '11-hamle.json',
  12: '12-nehase.json',
  13: '13-paguemen.json',
};

const dayCache = new Map<
  string,
  { expiresAt: number; data: ExternalLiturgicalData }
>();
const gitsaweMonthCache = new Map<
  number,
  { expiresAt: number; payload: GitsaweMonthJson }
>();
const sinksarMonthCache = new Map<
  number,
  { expiresAt: number; payload: SinksarMonthJson }
>();

interface GitsaweMisbakEntry {
  book?: string;
  chapter_verse?: string;
  verses?: string[];
}

interface GitsaweGospelEntry {
  book?: string;
  chapter_verse?: string;
  incipit?: string;
}

interface GitsaweServiceBlock {
  ምስባክ?: GitsaweMisbakEntry | null;
  ወንጌል?: GitsaweGospelEntry | null;
  ቅዳሴ?: string | null;
}

interface GitsaweDayJson {
  day_number?: string;
  commemoration?: string;
  services?: {
    ዘቅዳሴ?: GitsaweServiceBlock | null;
    ዘነግህ?: GitsaweServiceBlock | null;
    ዘሠርክ?: GitsaweServiceBlock | null;
  };
}

interface GitsaweMonthJson {
  days?: GitsaweDayJson[];
}

interface SinksarEntryJson {
  title?: string;
  text?: string;
}

interface SinksarDayJson {
  day?: number;
  annualFeasts?: {
    heading?: string;
    items?: Array<{ title?: string; sourceText?: string }>;
  };
  entries?: SinksarEntryJson[];
}

interface SinksarMonthJson {
  days?: SinksarDayJson[];
}

export function clearExternalLiturgicalCache(): void {
  dayCache.clear();
  gitsaweMonthCache.clear();
  sinksarMonthCache.clear();
}

function formatEthiopianCacheKey(
  year: number,
  month: number,
  day: number,
): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function cleanText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function cleanAmharicPunctuation(value: string | null | undefined): string {
  return cleanText(value).replace(/\s*[።፡]+$/g, '').trim();
}

function setDayCache(key: string, data: ExternalLiturgicalData): void {
  if (dayCache.size >= MAX_DAY_CACHE_ENTRIES) {
    const oldestKey = dayCache.keys().next().value;
    if (oldestKey) {
      dayCache.delete(oldestKey);
    }
  }
  dayCache.set(key, {
    expiresAt: Date.now() + DAY_CACHE_TTL_MS,
    data,
  });
}

async function fetchJsonWithTimeout<T>(
  url: string,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchFn(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractMisbakFromService(
  service?: GitsaweServiceBlock | null,
): { misbakGeEz: string; misbakContext: string } {
  if (!service?.ምስባክ) {
    return { misbakGeEz: '', misbakContext: '' };
  }

  const citation = [
    cleanText(service.ምስባክ.book),
    cleanText(service.ምስባክ.chapter_verse),
  ]
    .filter(Boolean)
    .join(' ');
  const verses = Array.isArray(service.ምስባክ.verses)
    ? service.ምስባክ.verses.map((v) => cleanText(v)).filter(Boolean)
    : [];

  const misbakGeEz = [citation, ...verses].filter(Boolean).join('\n');

  const contextParts: string[] = [];
  if (service.ወንጌል) {
    const gospelRef = [
      cleanText(service.ወንጌል.book),
      cleanText(service.ወንጌል.chapter_verse),
    ]
      .filter(Boolean)
      .join(' ');
    if (gospelRef) {
      contextParts.push(
        `ወንጌል፦ ${gospelRef}${service.ወንጌል.incipit ? ` («${cleanText(service.ወንጌል.incipit)}»)` : ''}`,
      );
    }
  }
  if (service.ቅዳሴ) {
    contextParts.push(`ቅዳሴ፦ ${cleanText(service.ቅዳሴ)}`);
  }

  return {
    misbakGeEz,
    misbakContext: contextParts.join(' • '),
  };
}

function parseRawGitsaweDay(
  monthJson: GitsaweMonthJson | null,
  day: number,
): {
  commemorationAmharic: string;
  misbakGeEz: string;
  misbakAmharic: string;
} {
  const days = monthJson?.days;
  if (!Array.isArray(days) || days.length === 0) {
    return { commemorationAmharic: '', misbakGeEz: '', misbakAmharic: '' };
  }

  const geezDay = toGeez(day);
  const entry =
    days.find((d) => cleanText(d.day_number) === geezDay) ??
    days[day - 1] ??
    null;
  if (!entry) {
    return { commemorationAmharic: '', misbakGeEz: '', misbakAmharic: '' };
  }

  const liturgy = extractMisbakFromService(entry.services?.ዘቅዳሴ);
  const matins = extractMisbakFromService(entry.services?.ዘነግህ);
  const vespers = extractMisbakFromService(entry.services?.ዘሠርክ);
  const chosen = liturgy.misbakGeEz
    ? liturgy
    : matins.misbakGeEz
      ? matins
      : vespers;

  return {
    commemorationAmharic: cleanAmharicPunctuation(entry.commemoration),
    misbakGeEz: chosen.misbakGeEz,
    misbakAmharic: chosen.misbakContext,
  };
}

function parseRawSinksarDay(
  monthJson: SinksarMonthJson | null,
  day: number,
): {
  synaxariumTitle: string;
  synaxariumSummary: string;
  feastTitles: string[];
} {
  const days = monthJson?.days;
  if (!Array.isArray(days) || days.length === 0) {
    return { synaxariumTitle: '', synaxariumSummary: '', feastTitles: [] };
  }

  const entry =
    days.find((d) => d.day === day) ??
    days[day - 1] ??
    null;
  if (!entry) {
    return { synaxariumTitle: '', synaxariumSummary: '', feastTitles: [] };
  }

  const feastTitles = (entry.annualFeasts?.items ?? [])
    .map((item) => cleanText(item.title))
    .filter(Boolean);

  const firstEntryTitle = cleanText(entry.entries?.[0]?.title);
  const synaxariumTitle =
    feastTitles[0] ||
    firstEntryTitle ||
    cleanText(entry.annualFeasts?.heading);

  const blocks: string[] = [];
  if (feastTitles.length > 0) {
    blocks.push(feastTitles.map((title) => `• ${title}`).join('\n'));
  }

  for (const item of entry.entries ?? []) {
    const title = cleanText(item.title);
    const text = cleanText(item.text);
    if (title && text) {
      blocks.push(title === synaxariumTitle ? text : `${title}\n${text}`);
    } else if (text) {
      blocks.push(text);
    }
  }

  return {
    synaxariumTitle,
    synaxariumSummary: cleanText(blocks.join('\n\n')),
    feastTitles,
  };
}

function parseRestApiResponses(payloads: {
  dateInfo: Record<string, any> | null;
  gitsawe: Record<string, any> | null;
  sinksar: Record<string, any> | null;
}): Partial<ExternalLiturgicalData> {
  const result: Partial<ExternalLiturgicalData> = {};

  const feasts = Array.isArray(payloads.dateInfo?.feasts)
    ? payloads.dateInfo!.feasts
        .map((f: any) => cleanText(f?.amharic))
        .filter(Boolean)
    : [];
  const commemorations = Array.isArray(payloads.dateInfo?.commemorations)
    ? payloads.dateInfo!.commemorations
        .map((c: any) => cleanText(c?.amharic))
        .filter(Boolean)
    : [];
  const gitsaweComm = cleanAmharicPunctuation(
    payloads.gitsawe?.gitsawe?.commemoration,
  );
  const combinedComm = Array.from(
    new Set([...feasts, ...commemorations, ...(gitsaweComm ? [gitsaweComm] : [])]),
  ).join(' • ');
  if (combinedComm) {
    result.commemorationAmharic = combinedComm;
  }

  const period = payloads.dateInfo?.fasting?.periods?.[0];
  if (period) {
    result.fastingPeriodAmharic = cleanText(period.amharic);
    result.fastingPeriodEnglish = cleanText(period.english);
  }

  const rawServices = payloads.gitsawe?.gitsawe?.services;
  if (rawServices) {
    const parsed = parseRawGitsaweDay(
      { days: [{ commemoration: gitsaweComm, services: rawServices }] },
      1,
    );
    if (parsed.misbakGeEz) result.misbakGeEz = parsed.misbakGeEz;
    if (parsed.misbakAmharic) result.misbakAmharic = parsed.misbakAmharic;
  }

  if (payloads.sinksar) {
    const annualItems = Array.isArray(payloads.sinksar.annualFeasts?.items)
      ? payloads.sinksar.annualFeasts.items
          .map((item: any) => cleanText(item?.title))
          .filter(Boolean)
      : [];
    const entries = Array.isArray(payloads.sinksar.entries)
      ? payloads.sinksar.entries
      : [];
    const sinksarParsed = parseRawSinksarDay(
      {
        days: [
          {
            day: 1,
            annualFeasts: payloads.sinksar.annualFeasts,
            entries,
          },
        ],
      },
      1,
    );
    if (sinksarParsed.synaxariumTitle || annualItems[0]) {
      result.synaxariumTitle =
        sinksarParsed.synaxariumTitle || annualItems[0] || '';
    }
    if (sinksarParsed.synaxariumSummary) {
      result.synaxariumSummary = sinksarParsed.synaxariumSummary;
    }
  }

  return result;
}

export function mergeCommemorationTexts(
  primary: string,
  extra: string,
): string {
  const base = cleanText(primary);
  const addition = cleanAmharicPunctuation(extra);
  if (!base) return addition;
  if (!addition) return base;

  const baseNorm = base.replace(/\s+/g, '');
  const parts = addition
    .split(/[•|]+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && !baseNorm.includes(p.replace(/\s+/g, '')));

  if (parts.length === 0) return base;
  return `${base} — ${parts.join(' • ')}`;
}

async function fetchRawMonthCached<T>(
  cache: Map<number, { expiresAt: number; payload: T }>,
  month: number,
  url: string,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<T | null> {
  const existing = cache.get(month);
  if (existing && existing.expiresAt > Date.now()) {
    return existing.payload;
  }
  const fetched = await fetchJsonWithTimeout<T>(url, fetchFn, timeoutMs);
  if (fetched) {
    cache.set(month, {
      expiresAt: Date.now() + MONTH_CACHE_TTL_MS,
      payload: fetched,
    });
  }
  return fetched;
}

/**
 * Fetches Ethiopian Orthodox daily liturgical data (Commemoration, Fasting,
 * Misbak, and Synaxarium) from EOTCDevAPI REST endpoints with fallback to the
 * official EOTCDevAPI structured monthly JSON datasets.
 */
export async function fetchExternalLiturgicalData(
  options: FetchExternalLiturgicalOptions,
): Promise<ExternalLiturgicalData | null> {
  const cacheKey = formatEthiopianCacheKey(
    options.year,
    options.month,
    options.day,
  );
  const cached = dayCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const fetchFn = options.fetchFn ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    return null;
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const apiBase = (
    options.apiBaseUrl ??
    process.env.EOTC_API_BASE_URL ??
    DEFAULT_EOTC_API_BASE
  ).replace(/\/+$/, '');

  const dateEndpoint = options.isToday
    ? `${apiBase}/v1/today?tz=Africa/Addis_Ababa`
    : `${apiBase}/v1/date/${cacheKey}?calendar=ethiopian`;

  const [dateInfoRes, gitsaweRes, sinksarRes] = await Promise.all([
    fetchJsonWithTimeout<Record<string, any>>(dateEndpoint, fetchFn, timeoutMs),
    fetchJsonWithTimeout<Record<string, any>>(
      `${apiBase}/v1/gitsawe/${cacheKey}?calendar=ethiopian`,
      fetchFn,
      timeoutMs,
    ),
    fetchJsonWithTimeout<Record<string, any>>(
      `${apiBase}/v1/sinksar/${cacheKey}?calendar=ethiopian`,
      fetchFn,
      timeoutMs,
    ),
  ]);

  const restMapped = parseRestApiResponses({
    dateInfo: dateInfoRes,
    gitsawe: gitsaweRes,
    sinksar: sinksarRes,
  });

  let rawGitsaweParsed = {
    commemorationAmharic: '',
    misbakGeEz: '',
    misbakAmharic: '',
  };
  let rawSinksarParsed = {
    synaxariumTitle: '',
    synaxariumSummary: '',
    feastTitles: [] as string[],
  };

  if (!restMapped.misbakGeEz || !restMapped.synaxariumSummary) {
    const gitsaweFile = GITSAWE_MONTH_FILES[options.month];
    const [rawGitsaweMonth, rawSinksarMonth] = await Promise.all([
      !restMapped.misbakGeEz && gitsaweFile
        ? fetchRawMonthCached(
            gitsaweMonthCache,
            options.month,
            `${RAW_EOTC_DATA_BASE}/gitsawe/${gitsaweFile}`,
            fetchFn,
            timeoutMs,
          )
        : Promise.resolve(null),
      !restMapped.synaxariumSummary
        ? fetchRawMonthCached(
            sinksarMonthCache,
            options.month,
            `${RAW_EOTC_DATA_BASE}/sinksar/${options.month}.json`,
            fetchFn,
            timeoutMs,
          )
        : Promise.resolve(null),
    ]);

    rawGitsaweParsed = parseRawGitsaweDay(rawGitsaweMonth, options.day);
    rawSinksarParsed = parseRawSinksarDay(rawSinksarMonth, options.day);
  }

  const combinedCommemoration = mergeCommemorationTexts(
    restMapped.commemorationAmharic || rawGitsaweParsed.commemorationAmharic,
    rawSinksarParsed.feastTitles.slice(0, 2).join(' • '),
  );

  const result: ExternalLiturgicalData = {
    commemorationAmharic: combinedCommemoration,
    fastingPeriodAmharic: restMapped.fastingPeriodAmharic ?? '',
    fastingPeriodEnglish: restMapped.fastingPeriodEnglish ?? '',
    misbakGeEz: restMapped.misbakGeEz || rawGitsaweParsed.misbakGeEz,
    misbakAmharic: restMapped.misbakAmharic || rawGitsaweParsed.misbakAmharic,
    synaxariumTitle:
      restMapped.synaxariumTitle || rawSinksarParsed.synaxariumTitle,
    synaxariumSummary:
      restMapped.synaxariumSummary || rawSinksarParsed.synaxariumSummary,
  };

  if (
    !result.commemorationAmharic &&
    !result.misbakGeEz &&
    !result.synaxariumSummary
  ) {
    return null;
  }

  setDayCache(cacheKey, result);
  return result;
}

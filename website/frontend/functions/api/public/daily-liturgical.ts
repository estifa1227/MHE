import {
  getCurrentEthiopianDateInAddisAbaba,
  getEthiopianCalendarDayInfo,
  getOrthodoxFastingForDate,
  gregorianToEthiopian,
  toGeez,
} from '@mahbere/shared';
import type { PagesFunctionContext } from '../[[path]].js';

export interface DailyLiturgicalEdgeEnv {
  BACKEND_ORIGIN?: string;
  BACKEND_API_URL?: string;
  VITE_API_BASE_URL?: string;
}

const RAW_EOTC_DATA_BASE =
  'https://raw.githubusercontent.com/natinael96/EOTCDevAPI/master/data';
const BACKEND_TIMEOUT_MS = 4000;
const EXTERNAL_TIMEOUT_MS = 5000;
const CF_CACHE_TTL_SECONDS = 43200; // 12 hours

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

interface GitsaweServiceBlock {
  ምስባክ?: {
    book?: string;
    chapter_verse?: string;
    verses?: string[];
  } | null;
  ወንጌል?: {
    book?: string;
    chapter_verse?: string;
    incipit?: string;
  } | null;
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

interface SinksarDayJson {
  day?: number;
  annualFeasts?: {
    heading?: string;
    items?: Array<{ title?: string }>;
  };
  entries?: Array<{ title?: string; text?: string }>;
}

function cleanText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function cleanAmharicPunctuation(value: string | null | undefined): string {
  return cleanText(value).replace(/\s*[።፡]+$/g, '').trim();
}

function mergeCommemorations(base: string, extra: string): string {
  const cleanBase = cleanText(base);
  const cleanExtra = cleanAmharicPunctuation(extra);
  if (!cleanBase) return cleanExtra;
  if (!cleanExtra) return cleanBase;

  const normalizedBase = cleanBase.replace(/\s+/g, '');
  const additions = cleanExtra
    .split(/[•|]+/)
    .map((part) => part.trim())
    .filter(
      (part) => part.length > 0 && !normalizedBase.includes(part.replace(/\s+/g, '')),
    );
  if (additions.length === 0) return cleanBase;
  return `${cleanBase} — ${additions.join(' • ')}`;
}

function resolveConfiguredBackendBase(env: DailyLiturgicalEdgeEnv): string | null {
  const raw =
    env.BACKEND_API_URL || env.VITE_API_BASE_URL || env.BACKEND_ORIGIN || '';
  const trimmed = raw
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim()
    .replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchJsonWithTimeout<T>(
  url: string,
  fetchFn: typeof fetch,
  timeoutMs: number,
  useCfEdgeCache = false,
): Promise<{ status: number; data: T | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const init: RequestInit & {
      cf?: { cacheTtl?: number; cacheEverything?: boolean };
    } = {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    };
    if (useCfEdgeCache) {
      init.cf = {
        cacheTtl: CF_CACHE_TTL_SECONDS,
        cacheEverything: true,
      };
    }

    const res = await fetchFn(url, init);
    if (!res.ok) {
      return { status: res.status, data: null };
    }
    return { status: res.status, data: (await res.json()) as T };
  } catch {
    return { status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

function extractMisbak(service?: GitsaweServiceBlock | null): {
  misbakGeEz: string;
  misbakAmharic: string;
} {
  if (!service?.ምስባክ) {
    return { misbakGeEz: '', misbakAmharic: '' };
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
    misbakAmharic: contextParts.join(' • '),
  };
}

function parseGitsaweDay(
  monthJson: { days?: GitsaweDayJson[] } | null,
  day: number,
): { commemoration: string; misbakGeEz: string; misbakAmharic: string } {
  const days = monthJson?.days;
  if (!Array.isArray(days) || days.length === 0) {
    return { commemoration: '', misbakGeEz: '', misbakAmharic: '' };
  }

  const geezDay = toGeez(day);
  const entry =
    days.find((d) => cleanText(d.day_number) === geezDay) ?? days[day - 1];
  if (!entry) {
    return { commemoration: '', misbakGeEz: '', misbakAmharic: '' };
  }

  const liturgy = extractMisbak(entry.services?.ዘቅዳሴ);
  const matins = extractMisbak(entry.services?.ዘነግህ);
  const vespers = extractMisbak(entry.services?.ዘሠርክ);
  const chosen = liturgy.misbakGeEz
    ? liturgy
    : matins.misbakGeEz
      ? matins
      : vespers;

  return {
    commemoration: cleanAmharicPunctuation(entry.commemoration),
    misbakGeEz: chosen.misbakGeEz,
    misbakAmharic: chosen.misbakAmharic,
  };
}

function parseSinksarDay(
  monthJson: { days?: SinksarDayJson[] } | null,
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

  const entry = days.find((d) => d.day === day) ?? days[day - 1];
  if (!entry) {
    return { synaxariumTitle: '', synaxariumSummary: '', feastTitles: [] };
  }

  const feastTitles = (entry.annualFeasts?.items ?? [])
    .map((item) => cleanText(item.title))
    .filter(Boolean);
  const firstTitle = cleanText(entry.entries?.[0]?.title);
  const synaxariumTitle =
    feastTitles[0] || firstTitle || cleanText(entry.annualFeasts?.heading);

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

function parseRequestedEthiopianDate(
  url: URL,
  todayEc: { year: number; month: number; day: number },
): { year: number; month: number; day: number } | { error: string } {
  const dateParam = url.searchParams.get('date')?.trim();
  if (dateParam) {
    const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dateParam);
    if (!match) {
      return { error: 'Invalid date parameter; expected YYYY-MM-DD' };
    }
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    if (url.searchParams.get('calendar')?.toLowerCase() === 'gregorian') {
      return gregorianToEthiopian({ year: y, month: m, day: d });
    }
    return { year: y, month: m, day: d };
  }

  const rawMonth = url.searchParams.get('month');
  const rawDay = url.searchParams.get('day');
  const rawYear = url.searchParams.get('year');

  const month = rawMonth ? Number(rawMonth) : todayEc.month;
  const day = rawDay ? Number(rawDay) : todayEc.day;
  const year = rawYear ? Number(rawYear) : todayEc.year;

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day)
  ) {
    return { error: 'Invalid Ethiopian date query parameters' };
  }

  return { year, month, day };
}

function getEdgeCache(): Cache | null {
  try {
    const cacheStorage = (
      globalThis as unknown as {
        caches?: CacheStorage & { default?: Cache };
      }
    ).caches;
    return cacheStorage?.default ?? null;
  } catch {
    return null;
  }
}

export async function handleDailyLiturgicalRequest(
  context: PagesFunctionContext<DailyLiturgicalEdgeEnv>,
  fetchFn: typeof fetch = fetch,
): Promise<Response> {
  const method = context.request.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    return new Response(
      JSON.stringify({
        error: {
          code: 'METHOD_NOT_ALLOWED',
          message: 'Method not allowed',
        },
      }),
      {
        status: 405,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          Allow: 'GET, HEAD',
        },
      },
    );
  }

  const incomingUrl = new URL(context.request.url);
  const todayEc = getCurrentEthiopianDateInAddisAbaba();
  const parsedDate = parseRequestedEthiopianDate(incomingUrl, todayEc);
  if ('error' in parsedDate) {
    return new Response(
      JSON.stringify({
        error: { code: 'INVALID_DATE', message: parsedDate.error },
      }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      },
    );
  }

  let dateInfo;
  try {
    dateInfo = getEthiopianCalendarDayInfo(
      parsedDate.year,
      parsedDate.month,
      parsedDate.day,
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: {
          code: 'INVALID_DATE',
          message:
            err instanceof Error
              ? err.message
              : 'Invalid Ethiopian calendar date',
        },
      }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      },
    );
  }

  const edgeCache = getEdgeCache();
  const ethCacheKeyUrl = new URL(
    `/api/public/daily-liturgical?year=${parsedDate.year}&month=${parsedDate.month}&day=${parsedDate.day}`,
    incomingUrl.origin,
  ).toString();
  const cacheRequest = new Request(ethCacheKeyUrl, { method: 'GET' });

  // 1. Check backend if configured (with 4s timeout)
  const backendBase = resolveConfiguredBackendBase(context.env);
  let backendPayload: Record<string, any> | null = null;
  if (backendBase) {
    const backendUrl = new URL(
      `${backendBase}/api/public/daily-liturgical`,
    );
    backendUrl.search = incomingUrl.search;
    const backendRes = await fetchJsonWithTimeout<Record<string, any>>(
      backendUrl.toString(),
      fetchFn,
      BACKEND_TIMEOUT_MS,
    );

    if (backendRes.status === 200 && backendRes.data?.reading) {
      backendPayload = backendRes.data;
      const reading = backendPayload.reading;
      const hasMisbak = Boolean(
        cleanText(reading.misbakGeEz) || cleanText(reading.misbakAmharic),
      );
      const hasSynaxarium = Boolean(cleanText(reading.synaxariumSummary));
      if (hasMisbak && hasSynaxarium) {
        return new Response(JSON.stringify(backendPayload), {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=300, s-maxage=3600',
          },
        });
      }
    }
  }

  // 2. Check Cloudflare edge cache when falling back to external dataset
  if (edgeCache && !backendPayload) {
    const cachedRes = await edgeCache.match(cacheRequest);
    if (cachedRes) {
      return cachedRes;
    }
  }

  // 3. Fetch open-source EOTCDevAPI monthly Gitsawe + Sinksar JSON datasets
  const gitsaweFile = GITSAWE_MONTH_FILES[parsedDate.month];
  const [gitsaweRes, sinksarRes] = await Promise.all([
    gitsaweFile
      ? fetchJsonWithTimeout<{ days?: GitsaweDayJson[] }>(
          `${RAW_EOTC_DATA_BASE}/gitsawe/${gitsaweFile}`,
          fetchFn,
          EXTERNAL_TIMEOUT_MS,
          true,
        )
      : Promise.resolve({ status: 0, data: null }),
    fetchJsonWithTimeout<{ days?: SinksarDayJson[] }>(
      `${RAW_EOTC_DATA_BASE}/sinksar/${parsedDate.month}.json`,
      fetchFn,
      EXTERNAL_TIMEOUT_MS,
      true,
    ),
  ]);

  const gitsaweDay = parseGitsaweDay(gitsaweRes.data, parsedDate.day);
  const sinksarDay = parseSinksarDay(sinksarRes.data, parsedDate.day);
  const localFasting = getOrthodoxFastingForDate(
    parsedDate.year,
    parsedDate.month,
    parsedDate.day,
  );

  const backendReading = backendPayload?.reading ?? {};
  const externalCommemoration = mergeCommemorations(
    gitsaweDay.commemoration,
    sinksarDay.feastTitles.slice(0, 2).join(' • '),
  );
  const metasebiyaAmharic = cleanText(backendReading.metasebiyaAmharic)
    ? mergeCommemorations(backendReading.metasebiyaAmharic, externalCommemoration)
    : mergeCommemorations(
        dateInfo.defaultCommemoration.amharic,
        externalCommemoration,
      );
  const metasebiyaEnglish =
    cleanText(backendReading.metasebiyaEnglish) ||
    dateInfo.defaultCommemoration.english;
  const misbakGeEz =
    cleanText(backendReading.misbakGeEz) || gitsaweDay.misbakGeEz;
  const misbakAmharic =
    cleanText(backendReading.misbakAmharic) || gitsaweDay.misbakAmharic;
  const synaxariumTitle =
    cleanText(backendReading.synaxariumTitle) || sinksarDay.synaxariumTitle;
  const synaxariumSummary =
    cleanText(backendReading.synaxariumSummary) || sinksarDay.synaxariumSummary;
  const fastingLabelAm =
    cleanText(backendReading.fastingLabelAm) || localFasting?.labelAm || '';
  const fastingLabelEn =
    cleanText(backendReading.fastingLabelEn) || localFasting?.labelEn || '';

  const isToday =
    parsedDate.year === todayEc.year &&
    parsedDate.month === todayEc.month &&
    parsedDate.day === todayEc.day;

  const hasExternalText = Boolean(
    misbakGeEz || misbakAmharic || synaxariumSummary,
  );
  const responsePayload = {
    dateInfo,
    isToday,
    source: hasExternalText ? 'EXTERNAL_API' : 'DEFAULT_MONTHLY',
    ethiopianDateFormatted: dateInfo.formattedGeezAm,
    commemoration: metasebiyaAmharic,
    fastingLabelAm,
    fastingLabelEn,
    misbakGeEz,
    misbakAmharic,
    synaxariumTitle,
    synaxariumSummary,
    reading: {
      id: backendReading.id ?? null,
      ethiopianMonth: parsedDate.month,
      ethiopianDay: parsedDate.day,
      ethiopianYear: backendReading.ethiopianYear ?? null,
      metasebiyaAmharic,
      metasebiyaEnglish,
      fastingLabelAm,
      fastingLabelEn,
      misbakGeEz,
      misbakAmharic,
      synaxariumTitle,
      synaxariumSummary,
      updatedAt: backendReading.updatedAt ?? null,
    },
  };

  const jsonResponse = new Response(JSON.stringify(responsePayload), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=300, s-maxage=${CF_CACHE_TTL_SECONDS}`,
    },
  });

  if (edgeCache && hasExternalText) {
    const storePromise = edgeCache.put(cacheRequest, jsonResponse.clone());
    if (typeof context.waitUntil === 'function') {
      context.waitUntil(storePromise);
    } else {
      await storePromise;
    }
  }

  return jsonResponse;
}

export async function onRequest(
  context: PagesFunctionContext<DailyLiturgicalEdgeEnv>,
): Promise<Response> {
  return handleDailyLiturgicalRequest(context);
}

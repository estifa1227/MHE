export const DEFAULT_DEACON_TITLE_EN = 'Dn.';
export const DEFAULT_DEACON_TITLE_AM = 'ዲ/ን';

export interface ClericalTitlePreset {
  valueEn: string;
  valueAm: string;
  labelEn: string;
  labelAm: string;
}

export const CLERICAL_TITLE_PRESETS: readonly ClericalTitlePreset[] = [
  {
    valueEn: 'Dn.',
    valueAm: 'ዲ/ን',
    labelEn: 'Deacon (Dn.)',
    labelAm: 'ዲያቆን (ዲ/ን)',
  },
  {
    valueEn: 'Liqe Diakonat',
    valueAm: 'ሊቀ ዲያቆናት',
    labelEn: 'Archdeacon (Liqe Diakonat)',
    labelAm: 'ሊቀ ዲያቆናት',
  },
  {
    valueEn: 'Memhir',
    valueAm: 'መምህር',
    labelEn: 'Memhir (Teacher)',
    labelAm: 'መምህር',
  },
] as const;

export interface FormatDeaconNameOptions {
  /** Optional clerical title override (e.g., "Dn.", "ዲ/ን", "ሊቀ ዲያቆናት", "መምህር") */
  title?: string | null;
  /** Optional Amharic clerical title override */
  titleAm?: string | null;
  /** Optional account role; ADMIN without a deacon title keeps its non-deacon name */
  role?: string | null;
  /** Preferred display language when both English and Amharic names are available */
  lang?: 'en' | 'am';
}

const KNOWN_TITLE_ALIASES: Record<string, { en: string; am: string }> = {
  dn: { en: 'Dn.', am: 'ዲ/ን' },
  'dn.': { en: 'Dn.', am: 'ዲ/ን' },
  deacon: { en: 'Dn.', am: 'ዲ/ን' },
  'ዲ/ን': { en: 'Dn.', am: 'ዲ/ን' },
  'ዲ.ን': { en: 'Dn.', am: 'ዲ/ን' },
  ዲያቆን: { en: 'Dn.', am: 'ዲ/ን' },
  'liqe diakonat': { en: 'Liqe Diakonat', am: 'ሊቀ ዲያቆናት' },
  archdeacon: { en: 'Liqe Diakonat', am: 'ሊቀ ዲያቆናት' },
  'ሊቀ ዲያቆናት': { en: 'Liqe Diakonat', am: 'ሊቀ ዲያቆናት' },
  'ሊ/ዲ': { en: 'Liqe Diakonat', am: 'ሊቀ ዲያቆናት' },
  memhir: { en: 'Memhir', am: 'መምህር' },
  መምህር: { en: 'Memhir', am: 'መምህር' },
};

const STANDARD_PREFIX_PATTERNS: readonly RegExp[] = [
  /^(?:dn\.?|deacon)(?=\s|$)/i,
  /^(?:ዲ\/ን\.?|ዲ\.ን\.?)/u,
  /^(?:ዲያቆን|ሊ\/ዲ\.?|ሊቀ\s+ዲያቆናት|መምህር)(?=\s|$)/u,
  /^(?:liqe\s+diakonat|archdeacon|memhir)(?=\s|$)/i,
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isEthiopicOnlyName(value: string): boolean {
  return /[\u1200-\u137F]/.test(value) && !/[A-Za-z]/.test(value);
}

/**
 * Resolves paired English and Amharic clerical titles from optional overrides.
 * Defaults to "Dn." and "ዲ/ን".
 */
export function resolveClericalTitles(
  title?: string | null,
  titleAm?: string | null,
): { en: string; am: string } {
  const cleanTitle = title?.trim() ?? '';
  const cleanTitleAm = titleAm?.trim() ?? '';

  if (!cleanTitle && !cleanTitleAm) {
    return { en: DEFAULT_DEACON_TITLE_EN, am: DEFAULT_DEACON_TITLE_AM };
  }

  const aliasEn = cleanTitle
    ? KNOWN_TITLE_ALIASES[cleanTitle.toLowerCase()]
    : undefined;
  const aliasAm = cleanTitleAm
    ? KNOWN_TITLE_ALIASES[cleanTitleAm.toLowerCase()]
    : undefined;

  if (cleanTitle && cleanTitleAm) {
    return {
      en: aliasEn && isEthiopicOnlyName(cleanTitle) ? aliasEn.en : cleanTitle,
      am: aliasAm && !isEthiopicOnlyName(cleanTitleAm) ? aliasAm.am : cleanTitleAm,
    };
  }

  const resolvedAlias = aliasEn ?? aliasAm;
  if (resolvedAlias) {
    return resolvedAlias;
  }

  const single = cleanTitle || cleanTitleAm;
  return { en: single, am: single };
}

/**
 * Removes any leading ecclesiastical prefix variations (`Dn.`, `Dn`, `Deacon`, `ዲ/ን`, `ዲያቆን`, etc.)
 * repeatedly so duplicated titles never occur.
 */
export function stripDeaconTitlePrefix(
  name: string,
  extraTitles: Array<string | null | undefined> = [],
): string {
  let current = name.trim().replace(/\s+/g, ' ');
  if (!current) return '';

  const extraPatterns = extraTitles
    .map((t) => t?.trim() ?? '')
    .filter((t) => t.length > 0)
    .map((t) => new RegExp(`^${escapeRegExp(t)}(?=\\s|$)`, 'iu'));

  const patterns = [...STANDARD_PREFIX_PATTERNS, ...extraPatterns];

  let changed = true;
  while (changed && current.length > 0) {
    changed = false;
    for (const pattern of patterns) {
      const next = current.replace(pattern, '').trim();
      if (next !== current) {
        current = next;
        changed = true;
      }
    }
  }

  return current;
}

/**
 * Checks whether a name already starts with a deacon/clerical prefix.
 */
export function hasDeaconTitlePrefix(name: string | null | undefined): boolean {
  const trimmed = name?.trim() ?? '';
  if (!trimmed) return false;
  return STANDARD_PREFIX_PATTERNS.some((p) => p.test(trimmed));
}

function applySingleTitlePrefix(
  rawName: string,
  prefix: string,
  extraTitles: Array<string | null | undefined>,
): string {
  const clean = stripDeaconTitlePrefix(rawName, extraTitles);
  if (!clean) return rawName.trim();
  const cleanPrefix = prefix.trim();
  return cleanPrefix ? `${cleanPrefix} ${clean}` : clean;
}

/**
 * Formats both English and Amharic names with non-duplicated ecclesiastical titles.
 */
export function formatDeaconNameParts(
  fullName: string | null | undefined,
  fullNameAmharic?: string | null,
  options?: Omit<FormatDeaconNameOptions, 'lang'>,
): { english: string; amharic: string | null } {
  const rawEn = fullName?.trim().replace(/\s+/g, ' ') ?? '';
  const rawAm = fullNameAmharic?.trim().replace(/\s+/g, ' ') ?? '';

  const hasExplicitTitle = Boolean(
    options?.title?.trim() || options?.titleAm?.trim(),
  );
  const hasPrefixInName =
    hasDeaconTitlePrefix(rawEn) || hasDeaconTitlePrefix(rawAm);

  if (options?.role === 'ADMIN' && !hasExplicitTitle && !hasPrefixInName) {
    return {
      english: rawEn,
      amharic: rawAm || null,
    };
  }

  const titles = resolveClericalTitles(options?.title, options?.titleAm);
  const extraTitles = [options?.title, options?.titleAm, titles.en, titles.am];

  // If a single Ethiopic name was passed in the first parameter without fullNameAmharic
  if (rawEn && !rawAm && isEthiopicOnlyName(rawEn)) {
    const formattedAmOnly = applySingleTitlePrefix(rawEn, titles.am, extraTitles);
    return {
      english: formattedAmOnly,
      amharic: formattedAmOnly,
    };
  }

  const formattedEn = rawEn
    ? applySingleTitlePrefix(
        rawEn,
        isEthiopicOnlyName(rawEn) ? titles.am : titles.en,
        extraTitles,
      )
    : '';
  const formattedAm = rawAm
    ? applySingleTitlePrefix(rawAm, titles.am, extraTitles)
    : null;

  return {
    english: formattedEn || formattedAm || '',
    amharic: formattedAm,
  };
}

/**
 * Reusable formatter that ensures English deacon names include "Dn. " and Amharic names
 * include "ዲ/ን " without duplicate prefixes, while honoring clerical title overrides and
 * preserving non-deacon ADMIN titles.
 */
export function formatDeaconName(
  fullName: string | null | undefined,
  fullNameAmharic?: string | null,
  options?: FormatDeaconNameOptions,
): string {
  const parts = formatDeaconNameParts(fullName, fullNameAmharic, options);
  if (options?.lang === 'am') {
    return parts.amharic || parts.english;
  }
  return parts.english || parts.amharic || '';
}

/**
 * Normalizes profile names and clerical title fields before storing in the database.
 */
export function normalizeDeaconProfileNames(input: {
  fullName?: string | null;
  fullNameAm?: string | null;
  title?: string | null;
  titleAm?: string | null;
  role?: string | null;
  stripExtraTitles?: Array<string | null | undefined>;
}): {
  fullName: string;
  fullNameAm: string | null;
  title: string | null;
  titleAm: string | null;
} {
  const rawEn = (input.fullName ?? '').trim().replace(/\s+/g, ' ');
  const rawAm = input.fullNameAm?.trim().replace(/\s+/g, ' ') || null;
  const hasExplicitTitle = Boolean(
    input.title?.trim() || input.titleAm?.trim(),
  );
  const isDeaconName =
    hasDeaconTitlePrefix(rawEn) || hasDeaconTitlePrefix(rawAm);

  if (input.role === 'ADMIN' && !hasExplicitTitle && !isDeaconName) {
    return {
      fullName: rawEn,
      fullNameAm: rawAm,
      title: null,
      titleAm: null,
    };
  }

  const titles = resolveClericalTitles(input.title, input.titleAm);
  const extraTitles = [
    ...(input.stripExtraTitles ?? []),
    input.title,
    input.titleAm,
    titles.en,
    titles.am,
  ];

  const cleanEn = stripDeaconTitlePrefix(rawEn, extraTitles);
  const cleanAm = rawAm ? stripDeaconTitlePrefix(rawAm, extraTitles) : null;

  return {
    fullName: cleanEn
      ? `${isEthiopicOnlyName(cleanEn) ? titles.am : titles.en} ${cleanEn}`
      : rawEn,
    fullNameAm: cleanAm ? `${titles.am} ${cleanAm}` : null,
    title: titles.en,
    titleAm: titles.am,
  };
}

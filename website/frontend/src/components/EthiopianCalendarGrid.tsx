import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  ETHIOPIAN_MONTHS,
  formatDeaconName,
  formatDomainStatusLabel,
  formatEthiopianDateLocalized,
  generateEthiopianMonthGrid,
  getBahireHasabSummary,
  getCurrentEthiopianDateInAddisAbaba,
  stripDeaconTitlePrefix,
  type EthiopianCalendarCellData,
} from '@mahbere/shared';
import { useLanguage } from '../i18n/LanguageContext';
import type { ZikrTeraEventDto } from '../lib/api';

interface EthiopianCalendarGridProps {
  events?: ZikrTeraEventDto[];
  currentUserId?: string;
  initialYear?: number;
  initialMonth?: number;
  initialDay?: number;
  onSelectDay?: (cell: EthiopianCalendarCellData) => void;
  onSelectEvent?: (event: ZikrTeraEventDto) => void;
  showBahireHasab?: boolean;
}

/**
 * Interactive 13-month Ethiopian Calendar Grid (Meskerem - Pagume) with Ge'ez numerals,
 * Gregorian sub-dates, Orthodox feasts & fasts (Bahire Hasab), and Zikr Tera host badges.
 */
export function EthiopianCalendarGrid({
  events = [],
  currentUserId,
  initialYear,
  initialMonth,
  initialDay,
  onSelectDay,
  onSelectEvent,
  showBahireHasab = true,
}: EthiopianCalendarGridProps) {
  const { lang, t } = useLanguage();
  const todayEc = useMemo(() => getCurrentEthiopianDateInAddisAbaba(), []);

  const [viewYear, setViewYear] = useState(initialYear ?? todayEc.year);
  const [viewMonth, setViewMonth] = useState(initialMonth ?? todayEc.month);
  const [selectedDay, setSelectedDay] = useState<number>(
    initialDay ?? todayEc.day,
  );

  useEffect(() => {
    if (initialYear !== undefined) setViewYear(initialYear);
  }, [initialYear]);

  useEffect(() => {
    if (initialMonth !== undefined) setViewMonth(initialMonth);
  }, [initialMonth]);

  useEffect(() => {
    if (initialDay !== undefined) setSelectedDay(initialDay);
  }, [initialDay]);
  const [useGeezNumerals, setUseGeezNumerals] = useState(lang === 'am');
  const [showYearFeasts, setShowYearFeasts] = useState(false);

  const grid = useMemo(
    () => generateEthiopianMonthGrid(viewYear, viewMonth, lang),
    [viewYear, viewMonth, lang],
  );

  const bahireHasab = useMemo(
    () => getBahireHasabSummary(viewYear),
    [viewYear],
  );

  const eventsByDay = useMemo(() => {
    const map = new Map<number, ZikrTeraEventDto>();
    for (const ev of events) {
      if (
        ev.ethiopianYear === viewYear &&
        ev.ethiopianMonth === viewMonth
      ) {
        map.set(ev.scheduledEthiopianDay, ev);
      }
    }
    return map;
  }, [events, viewYear, viewMonth]);

  const clampedSelectedDay = Math.min(grid.daysInMonth, Math.max(1, selectedDay));
  const selectedCell = useMemo(
    () =>
      grid.cells.find(
        (c): c is EthiopianCalendarCellData =>
          c !== null && c.ethiopianDay === clampedSelectedDay,
      ) ?? null,
    [grid.cells, clampedSelectedDay],
  );
  const selectedEvent = eventsByDay.get(clampedSelectedDay) ?? null;

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(13);
    } else {
      setViewMonth((m) => m - 1);
    }
    setSelectedDay(1);
  };

  const goNextMonth = () => {
    if (viewMonth === 13) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
    setSelectedDay(1);
  };

  const jumpToday = () => {
    setViewYear(todayEc.year);
    setViewMonth(todayEc.month);
    setSelectedDay(todayEc.day);
    const todayGrid = generateEthiopianMonthGrid(
      todayEc.year,
      todayEc.month,
      lang,
    );
    const cell = todayGrid.cells.find(
      (c) => c && c.ethiopianDay === todayEc.day,
    );
    if (cell) onSelectDay?.(cell);
  };

  const handleCellClick = (cell: EthiopianCalendarCellData) => {
    setSelectedDay(cell.ethiopianDay);
    onSelectDay?.(cell);
    const ev = eventsByDay.get(cell.ethiopianDay);
    if (ev) onSelectEvent?.(ev);
  };

  const monthHeading =
    lang === 'am'
      ? `${grid.monthNameAm} ${useGeezNumerals ? grid.geezYear : grid.ethiopianYear} ዓ.ም.`
      : `${grid.monthNameEn} ${grid.ethiopianYear} E.C.`;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-parchment-300 dark:border-[#2E2925] bg-[#FAF7F2] dark:bg-[#1C1917] p-4 sm:p-6 shadow-sm space-y-4">
        {/* Top Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label={t('Previous month', 'ያለፈው ወር')}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-parchment-300 dark:border-[#2E2925] bg-white dark:bg-[#12100E] text-burgundy-900 dark:text-[#F5F0E8] hover:bg-parchment-100 dark:hover:bg-[#25211E] transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="min-w-[190px]">
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-burgundy-900 dark:text-[#F5F0E8] leading-tight">
                {monthHeading}
              </h2>
              <p className="text-[11px] text-ink-700 dark:text-[#B8AFA6]">
                {lang === 'am'
                  ? `ወንጌላዊ ${bahireHasab.evangelistNameAm} · ${grid.daysInMonth} ቀናት${grid.isLeapYear && viewMonth === 13 ? ' (ዘመነ ሉቃስ/ጳጉሜን ፮)' : ''}`
                  : `Year of St. ${bahireHasab.evangelistNameEn} · ${grid.daysInMonth} days${grid.isLeapYear ? ' (Leap Year)' : ''}`}
              </p>
            </div>

            <button
              type="button"
              onClick={goNextMonth}
              aria-label={t('Next month', 'ቀጣዩ ወር')}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-parchment-300 dark:border-[#2E2925] bg-white dark:bg-[#12100E] text-burgundy-900 dark:text-[#F5F0E8] hover:bg-parchment-100 dark:hover:bg-[#25211E] transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={t('Select Year', 'ዓመት ይምረጡ')}
              value={viewYear}
              onChange={(e) => {
                setViewYear(Number(e.target.value));
                setSelectedDay(1);
              }}
              className="min-h-[38px] rounded-xl border border-parchment-300 dark:border-[#2E2925] bg-white dark:bg-[#12100E] px-2.5 py-1.5 text-xs font-semibold text-burgundy-900 dark:text-[#F5F0E8]"
            >
              {Array.from({ length: 11 }, (_, idx) => todayEc.year - 3 + idx).map(
                (yr) => (
                  <option key={yr} value={yr}>
                    {yr} {t('E.C.', 'ዓ.ም.')}
                  </option>
                ),
              )}
            </select>

            <button
              type="button"
              onClick={() => setUseGeezNumerals((v) => !v)}
              className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                useGeezNumerals
                  ? 'border-sacredGold-500 bg-sacredGold-500/20 text-burgundy-900 dark:text-sacredGold-300'
                  : 'border-parchment-300 dark:border-[#2E2925] bg-white dark:bg-[#12100E] text-ink-800 dark:text-[#B8AFA6]'
              }`}
            >
              {useGeezNumerals ? t("Ge'ez: On", 'ግዕዝ: ፩፪፫') : t("Ge'ez: Off", 'ቁጥር: 123')}
            </button>

            <button
              type="button"
              onClick={jumpToday}
              className="min-h-[38px] rounded-xl bg-burgundy-800 px-3.5 py-1.5 text-xs font-semibold text-parchment-50 hover:bg-burgundy-900 transition-colors"
            >
              {t('Today', 'ዛሬ')}
            </button>
          </div>
        </div>

        {/* 13-Month Quick Strip */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {ETHIOPIAN_MONTHS.map((m) => {
            const active = m.month === viewMonth;
            const hasEvent = events.some(
              (e) => e.ethiopianYear === viewYear && e.ethiopianMonth === m.month,
            );
            return (
              <button
                key={m.month}
                type="button"
                onClick={() => {
                  setViewMonth(m.month);
                  setSelectedDay(1);
                }}
                className={`shrink-0 inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-burgundy-800 bg-burgundy-800 text-parchment-50'
                    : 'border-parchment-300 dark:border-[#2E2925] bg-white dark:bg-[#12100E] text-ink-800 dark:text-[#E5DED5] hover:bg-parchment-100 dark:hover:bg-[#25211E]'
                }`}
              >
                <span>{lang === 'am' ? m.amharic : m.english}</span>
                {hasEvent && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      active ? 'bg-sacredGold-400' : 'bg-olive-700'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Weekday Headers (Monday-first so Sunday sits on the weekend column) */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center">
          {grid.headers.map((header, idx) => (
            <div
              key={header}
              className={`py-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-wide ${
                idx === 6
                  ? 'text-burgundy-800 dark:text-sacredGold-400'
                  : 'text-ink-700 dark:text-[#B8AFA6]'
              }`}
            >
              {header}
            </div>
          ))}
        </div>

        {/* Calendar Grid Cells */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {grid.cells.map((cell, idx) => {
            if (!cell) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[60px] sm:min-h-[96px] rounded-xl bg-parchment-100/40 dark:bg-[#12100E]/40 border border-transparent"
                />
              );
            }

            const zikrEvent = eventsByDay.get(cell.ethiopianDay);
            const isSelected = cell.ethiopianDay === clampedSelectedDay;
            const isMyZikr = Boolean(
              zikrEvent &&
                currentUserId &&
                (zikrEvent.isCurrentUserAssigned ||
                  zikrEvent.assignments.some(
                    (a) => a.deaconId === currentUserId,
                  )),
            );
            const isPatron = cell.feasts.some((f) => f.kind === 'patron');
            const isCathedral = cell.feasts.some((f) => f.kind === 'cathedral');
            const primaryFeast = cell.feasts[0] ?? null;

            const hostSummary = zikrEvent?.assignments?.[0]
              ? formatDeaconName(
                  zikrEvent.assignments[0].deacon.fullName,
                  zikrEvent.assignments[0].deacon.fullNameAm,
                  {
                    title: zikrEvent.assignments[0].deacon.title,
                    titleAm: zikrEvent.assignments[0].deacon.titleAm,
                    role: zikrEvent.assignments[0].deacon.role,
                    lang,
                  },
                )
              : null;

            return (
              <button
                key={cell.ethiopianDay}
                type="button"
                onClick={() => handleCellClick(cell)}
                className={`group relative min-h-[64px] sm:min-h-[104px] rounded-xl border p-1.5 sm:p-2 text-left flex flex-col justify-between transition-all ${
                  isSelected
                    ? 'border-burgundy-800 dark:border-sacredGold-400 bg-sacredGold-400/15 dark:bg-[#2A221B] ring-1 ring-burgundy-800 dark:ring-sacredGold-400'
                    : cell.isToday
                      ? 'border-sacredGold-500 bg-white dark:bg-[#25211E] ring-2 ring-sacredGold-500/70'
                      : zikrEvent
                        ? 'border-olive-700/50 bg-olive-800/5 dark:bg-[#1A2118]'
                        : 'border-parchment-300 dark:border-[#2E2925] bg-white dark:bg-[#12100E] hover:border-sacredGold-500/60'
                }`}
              >
                <div className="flex items-start justify-between gap-1 w-full">
                  <span
                    className={`font-serif text-sm sm:text-base font-bold leading-none ${
                      cell.isToday
                        ? 'text-burgundy-900 dark:text-sacredGold-300'
                        : cell.weekday === 0
                          ? 'text-burgundy-800 dark:text-[#E5989B]'
                          : 'text-ink-900 dark:text-[#F5F0E8]'
                    }`}
                  >
                    {useGeezNumerals ? cell.geezDay : cell.ethiopianDay}
                  </span>

                  <span className="text-[9px] sm:text-[10px] font-medium text-ink-700 dark:text-[#B8AFA6] shrink-0">
                    {lang === 'am' ? cell.gregorianShortAm : cell.gregorianShortEn}
                  </span>
                </div>

                {/* Compact Mobile Dots / Desktop Badges */}
                <div className="space-y-1 mt-1 w-full">
                  {/* Mobile indicator dots */}
                  <div className="flex sm:hidden items-center gap-1 flex-wrap">
                    {isPatron && (
                      <span className="h-1.5 w-1.5 rounded-full bg-sacredGold-500" />
                    )}
                    {isCathedral && (
                      <span className="h-1.5 w-1.5 rounded-full bg-burgundy-700" />
                    )}
                    {cell.fasting && (
                      <span className="h-1.5 w-1.5 rounded-full bg-olive-700" />
                    )}
                    {zikrEvent && (
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    )}
                  </div>

                  {/* Desktop pills */}
                  <div className="hidden sm:flex flex-col gap-1">
                    {primaryFeast && (
                      <span
                        className={`inline-block truncate rounded px-1.5 py-0.5 text-[10px] font-semibold leading-tight ${
                          isPatron
                            ? 'bg-sacredGold-500/25 text-burgundy-950 dark:text-sacredGold-300'
                            : isCathedral
                              ? 'bg-burgundy-800/15 text-burgundy-900 dark:bg-burgundy-800/40 dark:text-parchment-100'
                              : 'bg-parchment-200/80 dark:bg-[#25211E] text-ink-800 dark:text-[#E5DED5]'
                        }`}
                      >
                        {lang === 'am'
                          ? primaryFeast.labelAm
                          : primaryFeast.labelEn}
                      </span>
                    )}

                    {cell.fasting && (
                      <span className="inline-block truncate rounded bg-olive-800/10 dark:bg-olive-900/30 px-1.5 py-0.5 text-[9px] font-semibold text-olive-800 dark:text-[#A3E635]">
                        {lang === 'am'
                          ? cell.fasting.labelAm
                          : cell.fasting.labelEn}
                      </span>
                    )}

                    {zikrEvent && (
                      <span
                        className={`inline-flex items-center gap-1 truncate rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          isMyZikr
                            ? 'bg-olive-800 text-white'
                            : 'bg-burgundy-800 text-parchment-50'
                        }`}
                      >
                        <CalendarClock className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate">
                          {hostSummary || t('Zikr Tera', 'ዝክረ ተራ')}
                          {zikrEvent.assignments.length > 1
                            ? ` +${zikrEvent.assignments.length - 1}`
                            : ''}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Legend + Bahire Hasab Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-parchment-300 dark:border-[#2E2925] pt-3 text-[11px] text-ink-700 dark:text-[#B8AFA6]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sacredGold-500" />
              {t('17th St. Stephen', '፲፯ ቅዱስ እስጢፋኖስ')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-burgundy-700" />
              {t('27th Medhanealem', '፳፯ መድኃኔዓለም')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-olive-700" />
              {t('Fasting Day', 'የጾም ቀን')}
            </span>
            {events.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                {t('Zikr Tera Sunday', 'የዝክረ ተራ እሑድ')}
              </span>
            )}
          </div>

          {showBahireHasab && (
            <button
              type="button"
              onClick={() => setShowYearFeasts((v) => !v)}
              className="inline-flex items-center gap-1 font-bold text-burgundy-800 dark:text-sacredGold-400 hover:underline"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {showYearFeasts
                ? t('Hide Bahire Hasab Feasts', 'የዓመቱን ባሕረ ሐሳብ ደብቅ')
                : t(
                    `Bahire Hasab ${viewYear} Feasts & Fasts`,
                    `የ${viewYear} ዓ.ም. ባሕረ ሐሳብ በዓላትና አጽዋማት`,
                  )}
            </button>
          )}
        </div>

        {/* Collapsible Bahire Hasab Movable Feasts Panel */}
        {showBahireHasab && showYearFeasts && (
          <div className="rounded-xl border border-parchment-300 dark:border-[#2E2925] bg-white dark:bg-[#12100E] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-base font-bold text-burgundy-900 dark:text-[#F5F0E8]">
                {t(
                  `Bahire Hasab Movable Feasts (${viewYear} E.C.)`,
                  `የ${viewYear} ዓ.ም. ባሕረ ሐሳብ ተንቀሳቃሽ በዓላትና አጽዋማት`,
                )}
              </h3>
              <span className="text-xs text-ink-700 dark:text-[#B8AFA6]">
                {lang === 'am'
                  ? `ዓመተ ዓለም ${bahireHasab.ameteAlem} · መባቻ ${bahireHasab.newYearDayNameAm}`
                  : `Amete Alem ${bahireHasab.ameteAlem} · New Year ${bahireHasab.newYearDayNameEn}`}
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {bahireHasab.movableFeasts.map((feast) => (
                <button
                  key={feast.key}
                  type="button"
                  onClick={() => {
                    setViewYear(feast.ethiopian.year);
                    setViewMonth(feast.ethiopian.month);
                    setSelectedDay(feast.ethiopian.day);
                  }}
                  className="rounded-xl border border-parchment-200 dark:border-[#2E2925] bg-parchment-50/70 dark:bg-[#1C1917] px-3 py-2 text-left hover:border-sacredGold-500 transition-colors"
                >
                  <p className="text-xs font-bold text-burgundy-900 dark:text-sacredGold-300">
                    {lang === 'am' ? feast.nameAm : feast.nameEn}
                  </p>
                  <p className="text-[11px] text-ink-700 dark:text-[#B8AFA6]">
                    {formatEthiopianDateLocalized(feast.ethiopian, lang, {
                      useGeez: useGeezNumerals,
                    })}{' '}
                    · <span className="font-mono">{feast.gregorianIsoDate}</span>
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Selected Day Detail Card */}
      {selectedCell && (
        <div className="rounded-2xl border border-parchment-300 dark:border-[#2E2925] bg-white dark:bg-[#1C1917] p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-burgundy-800 px-2.5 py-0.5 text-[11px] font-semibold text-sacredGold-300">
                  <Calendar className="h-3 w-3" />
                  {selectedCell.isToday
                    ? t('Today', 'ዛሬ')
                    : lang === 'am'
                      ? selectedCell.weekdayNameAm
                      : selectedCell.weekdayNameEn}
                </span>
                <span className="text-xs font-mono text-ink-700 dark:text-[#B8AFA6]">
                  {selectedCell.gregorianIsoDate}
                </span>
                {selectedCell.fasting && (
                  <span className="rounded-full bg-olive-800/15 px-2.5 py-0.5 text-[11px] font-bold text-olive-800 dark:text-[#A3E635]">
                    {lang === 'am'
                      ? selectedCell.fasting.labelAm
                      : selectedCell.fasting.labelEn}
                  </span>
                )}
              </div>
              <h3 className="mt-1.5 font-serif text-lg sm:text-xl font-bold text-burgundy-900 dark:text-[#F5F0E8]">
                {formatEthiopianDateLocalized(
                  {
                    year: selectedCell.ethiopianYear,
                    month: selectedCell.ethiopianMonth,
                    day: selectedCell.ethiopianDay,
                  },
                  lang,
                  { includeWeekday: true },
                )}
                {lang === 'am' && (
                  <span className="ml-2 text-sm text-sacredGold-600 dark:text-sacredGold-400">
                    (
                    {formatEthiopianDateLocalized(
                      {
                        year: selectedCell.ethiopianYear,
                        month: selectedCell.ethiopianMonth,
                        day: selectedCell.ethiopianDay,
                      },
                      'am',
                      { useGeez: true },
                    )}
                    )
                  </span>
                )}
              </h3>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-ink-800 dark:text-[#E5DED5]">
            <strong className="text-burgundy-900 dark:text-sacredGold-400">
              {t('Commemoration:', 'የዕለቱ መታሰቢያ፦')}
            </strong>{' '}
            {lang === 'am'
              ? selectedCell.commemoration.amharic
              : selectedCell.commemoration.english}
          </p>

          {selectedCell.feasts.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {selectedCell.feasts.map((f) => (
                <span
                  key={f.key}
                  className="inline-flex items-center gap-1 rounded-full border border-sacredGold-500/40 bg-sacredGold-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-burgundy-900 dark:text-sacredGold-300"
                >
                  <Star className="h-3 w-3 text-sacredGold-500" />
                  {lang === 'am' ? f.labelAm : f.labelEn}
                </span>
              ))}
            </div>
          )}

          {selectedEvent && (
            <div className="rounded-xl border border-olive-700/35 bg-olive-800/5 dark:bg-[#12100E] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-burgundy-900 dark:text-sacredGold-300 flex items-center gap-1.5">
                  <CalendarClock className="h-4 w-4 text-olive-800 dark:text-[#A3E635]" />
                  {t('Scheduled Zikr Tera Host Deacons', 'የዕለቱ የዝክረ ተራ ተረኛ ዲያቆናት')}
                </p>
                <span className="rounded-full border border-parchment-300 dark:border-[#2E2925] bg-white dark:bg-[#1C1917] px-2 py-0.5 text-[10px] font-bold">
                  {formatDomainStatusLabel(selectedEvent.status, lang)}
                </span>
              </div>

              {selectedEvent.assignments.length === 0 ? (
                <p className="text-xs text-ink-700 dark:text-[#B8AFA6]">
                  {t(
                    'Deacons have not been assigned yet.',
                    'ዲያቆናት እስካሁን አልተመደቡም።',
                  )}
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-3">
                  {selectedEvent.assignments.map((a) => {
                    const name = formatDeaconName(
                      a.deacon.fullName,
                      a.deacon.fullNameAm,
                      {
                        title: a.deacon.title,
                        titleAm: a.deacon.titleAm,
                        role: a.deacon.role,
                        lang,
                      },
                    );
                    const initial = (
                      stripDeaconTitlePrefix(name, [
                        a.deacon.title,
                        a.deacon.titleAm,
                      ]) || name
                    ).slice(0, 1);

                    return (
                      <div
                        key={a.id}
                        className="rounded-lg border border-parchment-300 dark:border-[#2E2925] bg-white dark:bg-[#1C1917] px-3 py-2 flex items-center gap-2.5"
                      >
                        {a.deacon.avatarUrl ? (
                          <img
                            src={a.deacon.avatarUrl}
                            alt={name}
                            className="h-8 w-8 rounded-full object-cover border border-sacredGold-500/40 shrink-0"
                          />
                        ) : (
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-burgundy-800 text-sacredGold-400 text-xs font-bold shrink-0">
                            {initial}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold text-sacredGold-600 dark:text-sacredGold-400">
                            {t(`Host #${a.slotNumber}`, `ተረኛ #${a.slotNumber}`)}
                          </p>
                          <p className="text-xs font-semibold text-burgundy-900 dark:text-[#F5F0E8] truncate">
                            {name}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

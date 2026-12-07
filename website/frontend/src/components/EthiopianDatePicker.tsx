import {
  ETHIOPIAN_MONTHS,
  ethiopianPartsToIso,
  getCurrentEthiopianDateInAddisAbaba,
  getEthiopianMonthDays,
} from '../utils/ethiopianCalendar';
import { useLanguage } from '../i18n/LanguageContext';

export interface EthiopianDatePickerValue {
  year: number;
  month: number;
  day: number;
  gregorianIsoDate: string;
  isoTimestamp: string;
}

interface EthiopianDatePickerProps {
  year: number;
  month: number;
  day?: number;
  onChange: (next: EthiopianDatePickerValue) => void;
  showDay?: boolean;
  allowPagume?: boolean;
  minYear?: number;
  maxYear?: number;
  label?: string;
  showGregorianHint?: boolean;
  showTodayButton?: boolean;
  className?: string;
}

/**
 * Ethiopian Calendar Date Selector (Month Meskerem-Pagume, leap-year-aware Day, Year E.C.)
 * that automatically converts selections to valid Gregorian ISO dates for backend storage.
 */
export function EthiopianDatePicker({
  year,
  month,
  day = 1,
  onChange,
  showDay = true,
  allowPagume = true,
  minYear = 2010,
  maxYear = 2030,
  label,
  showGregorianHint = true,
  showTodayButton = false,
  className = '',
}: EthiopianDatePickerProps) {
  const { lang, t } = useLanguage();
  const months = allowPagume
    ? ETHIOPIAN_MONTHS
    : ETHIOPIAN_MONTHS.filter((m) => m.month <= 12);

  const safeYear = Math.min(maxYear, Math.max(minYear, year));
  const safeMonth = allowPagume
    ? Math.min(13, Math.max(1, month))
    : Math.min(12, Math.max(1, month));
  const maxDays = getEthiopianMonthDays(safeYear, safeMonth);
  const safeDay = Math.min(maxDays, Math.max(1, day));

  const years: number[] = [];
  for (let y = minYear; y <= maxYear; y += 1) {
    years.push(y);
  }

  const emitChange = (nextYear: number, nextMonth: number, nextDay: number) => {
    const nextMax = getEthiopianMonthDays(nextYear, nextMonth);
    const clampedDay = Math.min(nextMax, Math.max(1, nextDay));
    const iso = ethiopianPartsToIso(nextYear, nextMonth, clampedDay);
    onChange({
      year: nextYear,
      month: nextMonth,
      day: clampedDay,
      gregorianIsoDate: iso.gregorianIsoDate,
      isoTimestamp: iso.isoTimestamp,
    });
  };

  const currentIso = ethiopianPartsToIso(safeYear, safeMonth, safeDay);

  return (
    <div className={`space-y-1.5 ${className}`}>
      {(label || showTodayButton) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <span className="block text-xs font-semibold text-ink-800 dark:text-[#E5DED5]">
              {label}
            </span>
          )}
          {showTodayButton && (
            <button
              type="button"
              onClick={() => {
                const today = getCurrentEthiopianDateInAddisAbaba();
                emitChange(
                  today.year,
                  allowPagume ? today.month : Math.min(12, today.month),
                  today.day,
                );
              }}
              className="text-[11px] font-bold text-burgundy-800 dark:text-sacredGold-400 hover:underline"
            >
              {t('Today', 'ዛሬ')}
            </button>
          )}
        </div>
      )}

      <div
        className={`grid gap-2 ${
          showDay ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        <select
          aria-label={t('Ethiopian Month', 'ወር')}
          value={safeMonth}
          onChange={(e) => emitChange(safeYear, Number(e.target.value), safeDay)}
          className="min-h-[42px] w-full rounded-xl border border-parchment-300 bg-white px-2.5 py-2 text-xs sm:text-sm font-medium text-ink-900 dark:border-[#2E2925] dark:bg-[#25211E] dark:text-[#F5F0E8]"
        >
          {months.map((m) => (
            <option key={m.month} value={m.month}>
              {m.month}. {lang === 'am' ? m.amharic : m.english}
            </option>
          ))}
        </select>

        {showDay && (
          <select
            aria-label={t('Ethiopian Day', 'ቀን')}
            value={safeDay}
            onChange={(e) => emitChange(safeYear, safeMonth, Number(e.target.value))}
            className="min-h-[42px] w-full rounded-xl border border-parchment-300 bg-white px-2.5 py-2 text-xs sm:text-sm font-medium text-ink-900 dark:border-[#2E2925] dark:bg-[#25211E] dark:text-[#F5F0E8]"
          >
            {Array.from({ length: maxDays }, (_, idx) => idx + 1).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        )}

        <select
          aria-label={t('Ethiopian Year', 'ዓመተ ምሕረት')}
          value={safeYear}
          onChange={(e) => emitChange(Number(e.target.value), safeMonth, safeDay)}
          className="min-h-[42px] w-full rounded-xl border border-parchment-300 bg-white px-2.5 py-2 text-xs sm:text-sm font-medium text-ink-900 dark:border-[#2E2925] dark:bg-[#25211E] dark:text-[#F5F0E8]"
        >
          {years.map((yr) => (
            <option key={yr} value={yr}>
              {yr} {t('E.C.', 'ዓ.ም.')}
            </option>
          ))}
        </select>
      </div>

      {showGregorianHint && (
        <p className="text-[11px] text-ink-700 dark:text-[#B8AFA6]">
          {t('Gregorian date:', 'በግሪጎሪያን አቆጣጠር፦')}{' '}
          <span className="font-mono">{currentIso.gregorianIsoDate}</span>
        </p>
      )}
    </div>
  );
}

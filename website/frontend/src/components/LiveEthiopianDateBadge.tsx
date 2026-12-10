import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Sparkles, Star } from 'lucide-react';
import {
  formatEthiopianDateLocalized,
  formatEthiopianMonthName,
  getOrthodoxDayFeasts,
  getOrthodoxFastingForDate,
  getTodayLiturgicalDayInfo,
  toGeez,
} from '../utils/ethiopianCalendar';
import { useLanguage } from '../i18n/LanguageContext';

interface LiveEthiopianDateBadgeProps {
  variant?: 'hero' | 'header' | 'card' | 'compact';
  calendarHref?: string;
  className?: string;
}

/**
 * Displays today's live Ethiopian date, Orthodox commemoration, and Bahire Hasab fasting status.
 */
export function LiveEthiopianDateBadge({
  variant = 'hero',
  calendarHref = '/daily-calendar',
  className = '',
}: LiveEthiopianDateBadgeProps) {
  const { lang, t } = useLanguage();
  const todayInfo = getTodayLiturgicalDayInfo();
  const ec = {
    year: todayInfo.ethiopianYear,
    month: todayInfo.ethiopianMonth,
    day: todayInfo.ethiopianDay,
  };

  const formattedStandard = formatEthiopianDateLocalized(ec, lang, {
    includeWeekday: true,
  });
  const formattedGeez = formatEthiopianDateLocalized(ec, 'am', {
    useGeez: true,
  });
  const fasting = getOrthodoxFastingForDate(ec.year, ec.month, ec.day);
  const feasts = getOrthodoxDayFeasts(ec.year, ec.month, ec.day);

  const commemorationLabel =
    lang === 'am'
      ? todayInfo.defaultCommemoration.amharic
      : todayInfo.defaultCommemoration.english;

  const fastingLabel = fasting
    ? lang === 'am'
      ? fasting.labelAm
      : fasting.labelEn
    : null;

  const compactDateLabel =
    lang === 'am'
      ? `${formatEthiopianMonthName(ec.month, 'am')} ${toGeez(ec.day)}`
      : `${formatEthiopianMonthName(ec.month, 'en')} ${ec.day}`;

  if (variant === 'compact') {
    return (
      <Link
        to={calendarHref}
        className={`inline-flex items-center gap-1 rounded-full border border-sacredGold-500/45 bg-sacredGold-500/10 dark:bg-[#25211E] dark:border-[#2E2925] px-2 py-1 text-[11px] font-semibold text-burgundy-900 dark:text-[#F5F0E8] hover:border-sacredGold-500 active:scale-95 transition-all whitespace-nowrap shrink-0 ${className}`}
        title={commemorationLabel}
      >
        <CalendarDays className="w-3.5 h-3.5 text-sacredGold-600 dark:text-sacredGold-400 shrink-0" />
        <span>{compactDateLabel}</span>
      </Link>
    );
  }

  if (variant === 'header') {
    return (
      <Link
        to={calendarHref}
        className="hidden xl:inline-flex items-center gap-1.5 rounded-lg border border-sacredGold-500/40 bg-parchment-100/90 dark:bg-[#25211E] dark:border-[#2E2925] px-2.5 py-1 text-[11px] font-semibold text-burgundy-900 dark:text-[#F5F0E8] hover:border-sacredGold-500 transition-colors whitespace-nowrap"
        title={commemorationLabel}
      >
        <CalendarDays className="w-4 h-4 text-sacredGold-600 dark:text-sacredGold-400 shrink-0" />
        <span>
          {lang === 'am'
            ? formattedGeez
            : formatEthiopianDateLocalized(ec, 'en')}
        </span>
      </Link>
    );
  }

  if (variant === 'hero') {
    return (
      <Link
        to={calendarHref}
        className="hero-enter hero-enter-delay-1 mt-3 inline-flex max-w-full flex-wrap items-center gap-2 rounded-2xl border border-sacredGold-400/45 bg-[#1f0a0d]/80 px-3.5 py-2 text-xs text-parchment-50 shadow-sm backdrop-blur-sm hover:border-sacredGold-300 transition-colors"
      >
        <CalendarDays className="w-4 h-4 text-sacredGold-300 shrink-0" />
        <span className="font-bold text-sacredGold-300">
          {formattedStandard}
          {lang === 'am' ? ` (${formattedGeez})` : ''}
        </span>
        <span className="text-parchment-200/70 hidden sm:inline">•</span>
        <span className="text-parchment-100 truncate max-w-[280px] sm:max-w-md">
          {commemorationLabel}
        </span>
        {fastingLabel && (
          <span className="inline-flex items-center gap-1 rounded-full bg-olive-800/80 px-2 py-0.5 text-[10px] font-semibold text-parchment-50">
            <Sparkles className="h-2.5 w-2.5 text-sacredGold-300" />
            {fastingLabel}
          </span>
        )}
      </Link>
    );
  }

  // 'card' variant for Private Portal Overview widgets
  return (
    <div className="rounded-2xl border border-sacredGold-500/45 bg-gradient-to-br from-parchment-50 to-sacredGold-400/10 dark:from-[#1C1917] dark:to-[#25211E] dark:border-[#2E2925] p-4 sm:p-5 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-800 px-2.5 py-0.5 text-[11px] font-semibold text-sacredGold-300">
              <CalendarDays className="w-4 h-4 shrink-0" />
              {t('Today in Ethiopian Calendar', 'የዛሬው የኢትዮጵያ ቀን')}
            </span>
            {Boolean(todayInfo?.isPatronSaintDay) && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sacredGold-500 px-2.5 py-0.5 text-[10px] font-bold text-burgundy-950">
                <Star className="w-3.5 h-3.5 shrink-0 fill-current" />
                {t('17th — St. Stephen Patron Feast', '፲፯ — የቅዱስ እስጢፋኖስ መታሰቢያ')}
              </span>
            )}
            {todayInfo.ethiopianDay === 27 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-burgundy-900 px-2.5 py-0.5 text-[10px] font-bold text-sacredGold-300 border border-sacredGold-500/40">
                <Star className="w-3.5 h-3.5 shrink-0 fill-current" />
                {t('27th — Medhanealem Cathedral Feast', '፳፯ — የመድኃኔዓለም ካቴድራል በዓል')}
              </span>
            )}
            {fastingLabel && (
              <span className="rounded-full border border-olive-700/35 bg-olive-800/10 px-2.5 py-0.5 text-[10px] font-bold text-olive-800 dark:text-[#A3E635]">
                {fastingLabel}
              </span>
            )}
          </div>

          <h2 className="font-serif text-lg sm:text-xl font-bold text-burgundy-900 dark:text-[#F5F0E8]">
            {formattedStandard}
            {lang === 'am' && (
              <span className="ml-2 text-sm font-semibold text-sacredGold-600 dark:text-sacredGold-400">
                ({formattedGeez})
              </span>
            )}
          </h2>

          <p className="text-xs sm:text-sm text-ink-800 dark:text-[#E5DED5]">
            <strong className="text-burgundy-800 dark:text-sacredGold-400">
              {t('Commemoration:', 'የዕለቱ መታሰቢያ፦')}
            </strong>{' '}
            {commemorationLabel}
          </p>

          {feasts.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {feasts.map((f) => (
                <span
                  key={f.key}
                  className="inline-flex rounded-full border border-parchment-300 dark:border-[#2E2925] bg-white/80 dark:bg-[#12100E] px-2 py-0.5 text-[10px] font-semibold text-burgundy-900 dark:text-[#F5F0E8]"
                >
                  {lang === 'am' ? f.labelAm : f.labelEn}
                </span>
              ))}
            </div>
          )}
        </div>

        <Link
          to={calendarHref}
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-parchment-300 dark:border-[#2E2925] bg-white dark:bg-[#12100E] px-3.5 py-2 text-xs font-bold text-burgundy-900 dark:text-[#F5F0E8] hover:bg-parchment-100 dark:hover:bg-[#2E2925] transition-colors"
        >
          <span>{t('Open 13-Month Calendar', 'ባለ 13 ወር ቀን መቁጠሪያ')}</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </Link>
      </div>
    </div>
  );
}

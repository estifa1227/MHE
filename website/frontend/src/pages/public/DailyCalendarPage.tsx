import { useEffect, useState } from 'react';
import { BookOpen, CalendarDays, Star } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { EthiopianCalendarGrid } from '../../components/EthiopianCalendarGrid';
import { EthiopianDatePicker } from '../../components/EthiopianDatePicker';
import { getCurrentEthiopianDateInAddisAbaba, getOrthodoxFastingForDate } from '../../utils/ethiopianCalendar';
import { publicApi, type DailyLiturgicalResponse } from '../../lib/api';

export function DailyCalendarPage() {
  const { lang, t } = useLanguage();
  const todayEc = getCurrentEthiopianDateInAddisAbaba();
  const [data, setData] = useState<DailyLiturgicalResponse | null>(null);
  const [year, setYear] = useState<number>(todayEc.year);
  const [month, setMonth] = useState<number>(todayEc.month);
  const [day, setDay] = useState<number>(todayEc.day);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDate = (m?: number, d?: number, y?: number) => {
    setLoading(true);
    setError(null);
    publicApi
      .getDailyLiturgical(m && d ? { month: m, day: d, ...(y ? { year: y } : {}) } : undefined)
      .then((res) => {
        if (!res?.dateInfo || !res?.reading) {
          setData(null);
          setError(t('Daily liturgical reading is temporarily unavailable.', 'የዕለቱ መታሰቢያ ለጊዜው አልተገኘም።'));
          return;
        }
        setData(res);
        setYear(res.dateInfo.ethiopianYear);
        setMonth(res.dateInfo.ethiopianMonth);
        setDay(res.dateInfo.ethiopianDay);
      })
      .catch(() => {
        setData(null);
        setError(t('Unable to load daily liturgical reading.', 'የዕለቱን መታሰቢያ መጫን አልተቻለም።'));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDate();
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-sacredGold-600">
            {t('Ethiopian Orthodox Liturgical Calendar', 'የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ስንክሳር')}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-bold text-burgundy-900">
            {t('13-Month Calendar, Misbak & Synaxarium', 'ባለ 13 ወር የኢትዮጵያ ዘመን አቆጣጠር፣ ምስባክ እና ስንክሳር')}
          </h1>
        </div>

        <EthiopianDatePicker
          year={year}
          month={month}
          day={day}
          showTodayButton
          onChange={(next) => {
            setYear(next.year);
            setMonth(next.month);
            setDay(next.day);
            loadDate(next.month, next.day, next.year);
          }}
        />
      </div>

      <EthiopianCalendarGrid
        initialYear={year}
        initialMonth={month}
        initialDay={day}
        onSelectDay={(cell) => {
          setYear(cell.ethiopianYear);
          setMonth(cell.ethiopianMonth);
          setDay(cell.ethiopianDay);
          loadDate(cell.ethiopianMonth, cell.ethiopianDay, cell.ethiopianYear);
        }}
      />

      {loading ? (
        <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-8 text-sm">
          {t('Loading liturgical calendar...', 'በመጫን ላይ...')}
        </div>
      ) : !data?.dateInfo || !data?.reading ? (
        <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-8 text-sm text-ink-700 flex flex-wrap items-center justify-between gap-3">
          <span>{error ?? t('Daily liturgical reading is unavailable.', 'የዕለቱ መታሰቢያ አልተገኘም።')}</span>
          <button
            type="button"
            onClick={() => loadDate(month, day, year)}
            className="rounded-lg border border-burgundy-800 px-3 py-1.5 text-xs font-semibold text-burgundy-900 hover:bg-parchment-200"
          >
            {t('Retry', 'እንደገና ሞክር')}
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div
            className={`rounded-2xl border p-6 sm:p-8 shadow-sm ${
              data.dateInfo?.isPatronSaintDay
                ? 'border-sacredGold-500 bg-sacredGold-400/15'
                : 'border-parchment-300 bg-parchment-50'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-800 px-3 py-1 text-xs font-semibold text-sacredGold-400">
                <CalendarDays className="w-4 h-4 shrink-0" />
                {data.isToday ? t('Today (Addis Ababa)', 'የዛሬ ቀን') : t('Selected Day', 'የተመረጠ ቀን')}
              </span>
              {data.dateInfo?.isPatronSaintDay && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sacredGold-500 px-3 py-1 text-xs font-bold text-burgundy-950">
                  <Star className="w-3.5 h-3.5 shrink-0 fill-current" />
                  {t('17th — Saint Stephen Patron Feast', '፲፯ — የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ መታሰቢያ')}
                </span>
              )}
              {(() => {
                const fast = getOrthodoxFastingForDate(
                  data.dateInfo.ethiopianYear,
                  data.dateInfo.ethiopianMonth,
                  data.dateInfo.ethiopianDay,
                );
                const fastLabel = fast
                  ? lang === 'am'
                    ? fast.labelAm
                    : fast.labelEn
                  : lang === 'am'
                    ? data.reading.fastingLabelAm
                    : data.reading.fastingLabelEn || data.reading.fastingLabelAm;
                if (!fastLabel) return null;
                return (
                  <span className="inline-flex items-center rounded-full border border-olive-700/35 bg-olive-800/10 px-3 py-1 text-xs font-semibold text-olive-800 dark:text-[#A3E635]">
                    {fastLabel}
                  </span>
                );
              })()}
            </div>

            <h2 className="mt-3 font-serif text-3xl font-bold text-burgundy-900">
              {lang === 'am'
                ? `${data.dateInfo.weekdayNameAm}፣ ${data.dateInfo.formattedGeezAm}`
                : `${data.dateInfo.weekdayNameEn}, ${data.dateInfo.formattedEn}`}
            </h2>

            <div className="mt-6 rounded-xl border border-parchment-300 bg-white dark:bg-[#14110F] dark:border-[#2E2925] p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-sacredGold-600">
                {t('Daily Commemoration', 'የቀኑ መታሰቢያ')}
              </p>
              <p className="mt-2 font-serif text-2xl font-bold text-burgundy-900 dark:text-[#F5F0E8]">
                {lang === 'am'
                  ? data.reading.metasebiyaAmharic
                  : data.reading.metasebiyaEnglish || data.reading.metasebiyaAmharic}
              </p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <article className="rounded-2xl border border-parchment-300 bg-parchment-50 dark:bg-[#1C1917] dark:border-[#2E2925] p-6 shadow-sm">
              <h3 className="font-serif text-2xl font-bold text-burgundy-900 dark:text-[#F5F0E8]">
                {t('Daily Misbak', 'የቀኑ ምስባክ')}
              </h3>
              {data.reading.misbakGeEz || data.reading.misbakAmharic ? (
                <div className="mt-4 space-y-3">
                  {data.reading.misbakGeEz && (
                    <p className="text-base font-semibold text-burgundy-900 dark:text-[#F5F0E8] whitespace-pre-line leading-relaxed">
                      {data.reading.misbakGeEz}
                    </p>
                  )}
                  {data.reading.misbakAmharic && (
                    <p
                      className={`text-sm text-ink-800 dark:text-[#D6CEC2] leading-relaxed whitespace-pre-line ${
                        data.reading.misbakGeEz
                          ? 'border-t border-parchment-200 dark:border-[#2E2925] pt-3'
                          : ''
                      }`}
                    >
                      {data.reading.misbakAmharic}
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-3 text-sm text-ink-700 dark:text-[#B8AFA6]">
                  {t(
                    'Misbak Psalm lines for this date are currently unavailable.',
                    'ለዚህ ቀን የምስባክ መዝሙር ለጊዜው አልተገኘም።',
                  )}
                </p>
              )}
            </article>

            <article className="rounded-2xl border border-parchment-300 bg-parchment-50 dark:bg-[#1C1917] dark:border-[#2E2925] p-6 shadow-sm">
              <h3 className="font-serif text-2xl font-bold text-burgundy-900 dark:text-[#F5F0E8] flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-sacredGold-600" />
                <span>{t('Synaxarium', 'የዕለቱ ስንክሳር')}</span>
              </h3>
              {data.reading.synaxariumTitle && (
                <p className="mt-3 font-semibold text-burgundy-900 dark:text-[#F5F0E8]">
                  {data.reading.synaxariumTitle}
                </p>
              )}
              <p className="mt-2 text-sm text-ink-800 dark:text-[#D6CEC2] leading-relaxed whitespace-pre-line">
                {data.reading.synaxariumSummary ||
                  t(
                    'Synaxarium summary for this date is currently unavailable.',
                    'ለዚህ ቀን የስንክሳር ታሪክ ለጊዜው አልተገኘም።',
                  )}
              </p>
            </article>
          </div>
        </div>
      )}
    </div>
  );
}

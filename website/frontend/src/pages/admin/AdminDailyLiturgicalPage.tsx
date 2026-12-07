import { useEffect, useState } from 'react';
import {
  ETHIOPIAN_MONTHS,
  formatEthiopianMonthName,
  getCurrentEthiopianDateInAddisAbaba,
  getEthiopianMonthDays,
  getMonthlyCommemoration,
} from '@mahbere/shared';
import { Calendar } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  adminApi,
  ApiClientError,
  type DailyLiturgicalReadingDto,
} from '../../lib/api';

export function AdminDailyLiturgicalPage() {
  const { lang, t } = useLanguage();
  const [readings, setReadings] = useState<DailyLiturgicalReadingDto[]>([]);
  const [month, setMonth] = useState(3);
  const [day, setDay] = useState(17);
  const [yearInput, setYearInput] = useState<string>('');
  const [metasebiyaAmharic, setMetasebiyaAmharic] = useState('');
  const [misbakGeEz, setMisbakGeEz] = useState('');
  const [misbakAmharic, setMisbakAmharic] = useState('');
  const [synaxariumTitle, setSynaxariumTitle] = useState('');
  const [synaxariumSummary, setSynaxariumSummary] = useState('');

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadReadings = async () => {
    const res = await adminApi.getDailyLiturgical();
    setReadings(res.readings);
  };

  useEffect(() => {
    void loadReadings();
  }, []);

  // Pre-fill form when month/day/year changes
  useEffect(() => {
    const targetYear = yearInput.trim() ? Number(yearInput.trim()) : null;
    const match = readings.find(
      (r) =>
        r.ethiopianMonth === month &&
        r.ethiopianDay === day &&
        (r.ethiopianYear ?? null) === targetYear,
    );
    if (match) {
      setMetasebiyaAmharic(match.metasebiyaAmharic);
      setMisbakGeEz(match.misbakGeEz);
      setMisbakAmharic(match.misbakAmharic);
      setSynaxariumTitle(match.synaxariumTitle);
      setSynaxariumSummary(match.synaxariumSummary);
    } else {
      try {
        setMetasebiyaAmharic(getMonthlyCommemoration(day).amharic);
      } catch {
        setMetasebiyaAmharic('');
      }
      setMisbakGeEz('');
      setMisbakAmharic('');
      setSynaxariumTitle('');
      setSynaxariumSummary('');
    }
  }, [month, day, yearInput, readings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await adminApi.saveDailyLiturgical({
        ethiopianMonth: month,
        ethiopianDay: day,
        ethiopianYear: yearInput.trim() ? Number(yearInput.trim()) : null,
        metasebiyaAmharic,
        misbakGeEz,
        misbakAmharic,
        synaxariumTitle,
        synaxariumSummary,
      });
      setMessage(t('Daily liturgical reading saved.', 'የዕለቱ ንባብ ተቀምጧል።'));
      await loadReadings();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Save failed.', 'ማስቀመጥ አልተሳካም።'),
      );
    }
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        t('Delete this custom liturgical reading?', 'ይህን ብጁ የዕለቱ ንባብ ይሰርዙ?'),
      )
    )
      return;
    setMessage(null);
    setError(null);
    try {
      await adminApi.deleteDailyLiturgical(id);
      setMessage(t('Custom reading deleted.', 'ብጁ ንባቡ ተሰርዟል።'));
      await loadReadings();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Delete failed.', 'መሰረዝ አልተቻለም።'),
      );
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-burgundy-900 to-burgundy-950 p-5 text-parchment-50 shadow-md flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sacredGold-400">
          <Calendar className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-serif text-xl sm:text-3xl font-bold">
            {t('Daily Liturgical Readings (Synaxarium & Misbak)', 'የዕለቱ መታሰቢያ፣ ምስባክ እና ስንክሳር')}
          </h1>
          <p className="text-xs text-parchment-200/85 mt-0.5">
            {t(
              'Manage public daily commemoration, Misbak, and Synaxarium entries by Ethiopian month and day.',
              'በየወሩ እና በየቀኑ የሚታዩ የዕለቱ መታሰቢያ፣ ምስባክ እና ስንክሳር መዝገቦችን ያስተዳድሩ።',
            )}
          </p>
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-olive-700/40 bg-olive-800/10 px-4 py-2.5 text-xs font-semibold text-olive-900">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold">
              {t('Ethiopian Month (1–13)', 'የኢትዮጵያ ወር (1–13)')}
            </label>
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            >
              {ETHIOPIAN_MONTHS.map((m) => (
                <option key={m.month} value={m.month}>
                  {m.month}. {lang === 'am' ? m.amharic : m.english}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold">
              {t('Ethiopian Day (1–30)', 'ቀን (1–30)')}
            </label>
            <select
              value={day}
              onChange={(e) => setDay(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            >
              {Array.from(
                {
                  length: getEthiopianMonthDays(
                    yearInput.trim()
                      ? Number(yearInput.trim())
                      : getCurrentEthiopianDateInAddisAbaba().year,
                    month,
                  ),
                },
                (_, idx) => idx + 1,
              ).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold">
              {t(
                'Ethiopian Year Override (Blank = Recurring Every Year)',
                'ዓመተ ምሕረት (ባዶ ከተተወ በየዓመቱ ይደገማል)',
              )}
            </label>
            <input
              type="number"
              placeholder={t('Recurring (leave blank)', 'በየዓመቱ የሚደገም (ባዶ ይተዉ)')}
              value={yearInput}
              onChange={(e) => setYearInput(e.target.value)}
              className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold">
            {t('Daily Commemoration (Amharic) *', 'የዕለቱ መታሰቢያ (በአማርኛ) *')}
          </label>
          <input
            type="text"
            required
            value={metasebiyaAmharic}
            onChange={(e) => setMetasebiyaAmharic(e.target.value)}
            className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold">
              {t("Misbak (Ge'ez)", 'የዕለቱ ምስባክ (በግዕዝ)')}
            </label>
            <textarea
              rows={3}
              value={misbakGeEz}
              onChange={(e) => setMisbakGeEz(e.target.value)}
              className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">
              {t(
                'Misbak (Amharic + Psalm Ref)',
                'ምስባክ (በአማርኛ እና የመዝሙር ምዕራፍ/ቁጥር)',
              )}
            </label>
            <textarea
              rows={3}
              value={misbakAmharic}
              onChange={(e) => setMisbakAmharic(e.target.value)}
              className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold">
            {t('Synaxarium Title', 'የዕለቱ ስንክሳር ርዕስ')}
          </label>
          <input
            type="text"
            value={synaxariumTitle}
            onChange={(e) => setSynaxariumTitle(e.target.value)}
            className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold">
            {t('Synaxarium Summary', 'የዕለቱ ስንክሳር አጭር ታሪክ')}
          </label>
          <textarea
            rows={4}
            value={synaxariumSummary}
            onChange={(e) => setSynaxariumSummary(e.target.value)}
            className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          className="rounded-xl bg-burgundy-800 px-5 py-2.5 text-sm font-semibold text-parchment-50 hover:bg-burgundy-900"
        >
          {t('Save Liturgical Reading', 'የዕለቱን ንባብ አስቀምጥ')}
        </button>
      </form>

      <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 sm:p-6 shadow-sm">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-burgundy-900 mb-3">
          {t(
            'Saved Custom & Recurring Readings',
            'የተቀመጡ ብጁ እና ዓመታዊ ንባቦች',
          )}{' '}
          ({readings.length})
        </h2>

        <div className="space-y-3 sm:hidden">
          {readings.map((r) => (
            <div
              key={r.id ?? `${r.ethiopianMonth}-${r.ethiopianDay}`}
              className="rounded-xl border border-parchment-300 bg-white p-4 space-y-2.5"
            >
              <p className="text-xs font-semibold text-burgundy-900">
                {formatEthiopianMonthName(r.ethiopianMonth, lang)} {r.ethiopianDay} (
                {r.ethiopianYear ?? t('Recurring', 'በየዓመቱ')})
              </p>
              <p className="text-sm font-semibold text-ink-900 break-words">
                {r.metasebiyaAmharic}
              </p>
              {r.synaxariumTitle && (
                <p className="text-xs text-ink-700 break-words">
                  {r.synaxariumTitle}
                </p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMonth(r.ethiopianMonth);
                    setDay(r.ethiopianDay);
                    setYearInput(r.ethiopianYear ? String(r.ethiopianYear) : '');
                  }}
                  className="min-h-[44px] flex-1 rounded-lg border border-olive-700/30 bg-olive-50 px-3 py-2 text-xs font-semibold text-olive-800 hover:bg-olive-100"
                >
                  {t('Edit', 'አርትዕ')}
                </button>
                {r.id && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(r.id!)}
                    className="min-h-[44px] flex-1 rounded-lg border border-red-700/30 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    {t('Delete', 'ሰርዝ')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-parchment-300 text-xs uppercase text-ink-700">
                <th className="py-2">{t('Date', 'ቀን')}</th>
                <th className="py-2">{t('Metasebiya', 'መታሰቢያ')}</th>
                <th className="py-2">{t('Synaxarium Title', 'የስንክሳር ርዕስ')}</th>
                <th className="py-2">{t('Actions', 'እርምጃዎች')}</th>
              </tr>
            </thead>
            <tbody>
              {readings.map((r) => (
                <tr key={r.id ?? `${r.ethiopianMonth}-${r.ethiopianDay}`} className="border-b border-parchment-200 last:border-0">
                  <td className="py-2.5 font-semibold whitespace-nowrap">
                    {formatEthiopianMonthName(r.ethiopianMonth, lang)}{' '}
                    {r.ethiopianDay} ({r.ethiopianYear ?? t('Recurring', 'በየዓመቱ')})
                  </td>
                  <td className="py-2.5">{r.metasebiyaAmharic}</td>
                  <td className="py-2.5 text-ink-700">{r.synaxariumTitle || '—'}</td>
                  <td className="py-2.5">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMonth(r.ethiopianMonth);
                          setDay(r.ethiopianDay);
                          setYearInput(r.ethiopianYear ? String(r.ethiopianYear) : '');
                        }}
                        className="text-olive-800 font-semibold hover:underline"
                      >
                        {t('Edit', 'አርትዕ')}
                      </button>
                      {r.id && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(r.id!)}
                          className="text-red-700 font-semibold hover:underline"
                        >
                          {t('Delete', 'ሰርዝ')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

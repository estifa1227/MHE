import { useEffect, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import {
  formatDeaconName,
  formatDomainStatusLabel,
  formatLocalizedEthiopianDate,
  type AttendanceStatus,
} from '@mahbere/shared';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  attendanceApi,
  zikrTeraApi,
  type ZikrTeraEventDto,
} from '../../lib/api';

export function AttendanceManagementPage() {
  const { lang, t } = useLanguage();
  const [events, setEvents] = useState<ZikrTeraEventDto[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [roster, setRoster] = useState<
    Array<{
      deacon: {
        id: string;
        fullName: string;
        fullNameAm: string | null;
        title?: string | null;
        titleAm?: string | null;
        role?: string;
      };
      status: AttendanceStatus;
      notes: string;
    }>
  >([]);
  const [report, setReport] = useState<
    Array<
      ZikrTeraEventDto & {
        summary: {
          present: number;
          absent: number;
          excused: number;
          totalRecorded: number;
          attendanceRate: number;
        };
      }
    >
  >([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([zikrTeraApi.list(), attendanceApi.getMonthlyReport()]).then(
      ([zRes, rRes]) => {
        setEvents(zRes.events);
        setReport(rRes.report);
        if (zRes.events[0]) {
          setSelectedId(zRes.events[0].id);
        }
      },
    );
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    attendanceApi.getRoster(selectedId).then((res) => {
      setRoster(
        res.roster.map((item) => ({
          deacon: item.deacon,
          status: item.status ?? 'PRESENT',
          notes: item.notes ?? '',
        })),
      );
    });
  }, [selectedId]);

  const handleSave = async () => {
    if (!selectedId || roster.length === 0) return;
    setMessage(null);
    await attendanceApi.saveRoster(
      selectedId,
      roster.map((r) => ({
        deaconId: r.deacon.id,
        status: r.status,
        ...(r.notes.trim() ? { notes: r.notes.trim() } : {}),
      })),
    );
    const updatedReport = await attendanceApi.getMonthlyReport();
    setReport(updatedReport.report);
    setMessage(t('Attendance saved and logged.', 'የመገኘት መረጃው ተመዝግቧል።'));
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-burgundy-900 to-burgundy-950 p-5 text-parchment-50 shadow-md flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sacredGold-400">
          <ClipboardCheck className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-serif text-xl sm:text-3xl font-bold">
            {t('Attendance Management & Monthly Reports', 'የመገኘት ክትትል እና ወርሃዊ ሪፖርት')}
          </h1>
          <p className="text-xs text-parchment-200/85 mt-0.5">
            {t(
              'Mark deacon attendance per Zikr Tera gathering',
              'በየወሩ የዝክረ ተራ ጉባኤ የአባላትን መገኘት መመዝገቢያ',
            )}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1">
            <label className="block text-xs font-semibold text-ink-800">
              {t('Select Zikr Tera Gathering', 'የዝክረ ተራ ጉባኤ ይምረጡ')}
            </label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="mt-1 w-full min-h-[44px] max-w-md rounded-xl border border-parchment-300 bg-parchment-50 px-3 py-2 text-sm"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {formatLocalizedEthiopianDate(
                    {
                      ethiopianYear: ev.ethiopianYear,
                      ethiopianMonth: ev.ethiopianMonth,
                      ethiopianDay: ev.scheduledEthiopianDay,
                    },
                    lang,
                  )}{' '}
                  ({ev.gregorianIsoDate}) — {formatDomainStatusLabel(ev.status, lang)}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={!selectedId || roster.length === 0}
            className="min-h-[44px] rounded-xl bg-burgundy-800 px-5 py-2.5 text-sm font-semibold text-parchment-50 hover:bg-burgundy-900 disabled:opacity-60"
          >
            {t('Save Attendance', 'መገኘትን አስቀምጥ')}
          </button>
        </div>

        {message && (
          <p className="text-xs font-semibold text-olive-800">{message}</p>
        )}

        {/* Mobile Thumb-Friendly Attendance Cards (< sm) */}
        <div className="sm:hidden space-y-3">
          {roster.map((row, idx) => (
            <div
              key={row.deacon.id}
              className="rounded-xl border border-parchment-300 bg-white p-3.5 space-y-3"
            >
              <div>
                <p className="font-semibold text-sm text-burgundy-900">
                  {formatDeaconName(row.deacon.fullName, row.deacon.fullNameAm, {
                    title: row.deacon.title,
                    titleAm: row.deacon.titleAm,
                    role: row.deacon.role,
                    lang,
                  })}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(['PRESENT', 'ABSENT', 'EXCUSED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      const next = [...roster];
                      next[idx] = { ...row, status: st };
                      setRoster(next);
                    }}
                    className={`min-h-[44px] rounded-xl text-xs font-bold transition-colors ${
                      row.status === st
                        ? st === 'PRESENT'
                          ? 'bg-olive-800 text-white'
                          : st === 'ABSENT'
                            ? 'bg-red-700 text-white'
                            : 'bg-amber-600 text-white'
                        : 'border border-parchment-300 bg-parchment-50 text-ink-800'
                    }`}
                  >
                    {formatDomainStatusLabel(st, lang)}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={row.notes}
                onChange={(e) => {
                  const next = [...roster];
                  next[idx] = { ...row, notes: e.target.value };
                  setRoster(next);
                }}
                className="w-full rounded-xl border border-parchment-300 bg-parchment-50 px-3 py-2 text-xs"
                placeholder={t('Optional note', 'አማራጭ ማስታወሻ')}
              />
            </div>
          ))}
        </div>

        {/* Desktop Table (>= sm) */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-parchment-300 text-xs uppercase text-ink-700">
                <th className="py-2">{t('Deacon', 'ዲያቆን')}</th>
                <th className="py-2">{t('Status', 'ሁኔታ')}</th>
                <th className="py-2">{t('Notes', 'ማስታወሻ')}</th>
              </tr>
            </thead>
            <tbody>
              {roster.map((row, idx) => (
                <tr key={row.deacon.id} className="border-b border-parchment-200">
                  <td className="py-2.5 font-medium">
                    {formatDeaconName(
                      row.deacon.fullName,
                      row.deacon.fullNameAm,
                      {
                        title: row.deacon.title,
                        titleAm: row.deacon.titleAm,
                        role: row.deacon.role,
                        lang,
                      },
                    )}
                  </td>
                  <td className="py-2.5">
                    <select
                      value={row.status}
                      onChange={(e) => {
                        const next = [...roster];
                        next[idx] = {
                          ...row,
                          status: e.target.value as AttendanceStatus,
                        };
                        setRoster(next);
                      }}
                      className="rounded-lg border border-parchment-300 bg-white px-2.5 py-1 text-xs font-semibold"
                    >
                      <option value="PRESENT">{formatDomainStatusLabel('PRESENT', lang)}</option>
                      <option value="ABSENT">{formatDomainStatusLabel('ABSENT', lang)}</option>
                      <option value="EXCUSED">{formatDomainStatusLabel('EXCUSED', lang)}</option>
                    </select>
                  </td>
                  <td className="py-2.5">
                    <input
                      type="text"
                      value={row.notes}
                      onChange={(e) => {
                        const next = [...roster];
                        next[idx] = { ...row, notes: e.target.value };
                        setRoster(next);
                      }}
                      className="w-full rounded-lg border border-parchment-300 bg-white px-2.5 py-1 text-xs"
                      placeholder={t('Optional note', 'አማራጭ ማስታወሻ')}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 sm:p-6 shadow-sm">
        <h2 className="font-serif text-2xl font-bold text-burgundy-900">
          {t('Monthly Attendance Summary Report', 'ወርሃዊ የመገኘት ማጠቃለያ ሪፖርት')}
        </h2>
        <div className="sm:hidden mt-4 space-y-2.5">
          {report.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-parchment-300 bg-white p-3.5 text-xs space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <p className="font-semibold text-burgundy-900">
                  {formatLocalizedEthiopianDate(
                    {
                      ethiopianYear: r.ethiopianYear,
                      ethiopianMonth: r.ethiopianMonth,
                      ethiopianDay: r.scheduledEthiopianDay,
                    },
                    lang,
                  )}
                </p>
                <span className="font-bold text-burgundy-900">
                  {r.summary.attendanceRate}%
                </span>
              </div>
              <div className="flex gap-4">
                <span className="text-olive-800 font-semibold">
                  {t('Present:', 'የተገኙ፦')} {r.summary.present}
                </span>
                <span className="text-red-700 font-semibold">
                  {t('Absent:', 'ያልተገኙ፦')} {r.summary.absent}
                </span>
                <span className="text-amber-700 font-semibold">
                  {t('Excused:', 'በፈቃድ፦')} {r.summary.excused}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="hidden sm:block mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-parchment-300 text-xs uppercase text-ink-700">
                <th className="py-2">{t('Gathering', 'ጉባኤ')}</th>
                <th className="py-2">{t('Present', 'የተገኙ')}</th>
                <th className="py-2">{t('Absent', 'ያልተገኙ')}</th>
                <th className="py-2">{t('Excused', 'በፈቃድ')}</th>
                <th className="py-2">{t('Rate', 'መጠን')}</th>
              </tr>
            </thead>
            <tbody>
              {report.map((r) => (
                <tr key={r.id} className="border-b border-parchment-200 last:border-0">
                  <td className="py-2.5 font-medium">
                    {formatLocalizedEthiopianDate(
                      {
                        ethiopianYear: r.ethiopianYear,
                        ethiopianMonth: r.ethiopianMonth,
                        ethiopianDay: r.scheduledEthiopianDay,
                      },
                      lang,
                    )}
                  </td>
                  <td className="py-2.5 text-olive-800 font-semibold">
                    {r.summary.present}
                  </td>
                  <td className="py-2.5 text-red-700 font-semibold">
                    {r.summary.absent}
                  </td>
                  <td className="py-2.5 text-amber-700 font-semibold">
                    {r.summary.excused}
                  </td>
                  <td className="py-2.5 font-bold">{r.summary.attendanceRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

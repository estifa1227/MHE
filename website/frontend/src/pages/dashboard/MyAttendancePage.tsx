import { useEffect, useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import {
  formatDomainStatusLabel,
  formatLocalizedEthiopianDate,
  type AttendanceStatus,
} from '@mahbere/shared';
import { useLanguage } from '../../i18n/LanguageContext';
import { attendanceApi, type ZikrTeraEventDto } from '../../lib/api';

export function MyAttendancePage() {
  const { lang, t } = useLanguage();
  const [records, setRecords] = useState<
    Array<{
      id: string;
      status: AttendanceStatus;
      notes: string | null;
      zikrTera: ZikrTeraEventDto;
    }>
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    attendanceApi
      .getMy()
      .then((res) => setRecords(res.records))
      .finally(() => setLoading(false));
  }, []);

  const badgeColor = (status: AttendanceStatus) =>
    status === 'PRESENT'
      ? 'bg-olive-800/15 text-olive-800 border-olive-700/25'
      : status === 'ABSENT'
        ? 'bg-red-100 text-red-800 border-red-700/25'
        : 'bg-amber-100 text-amber-800 border-amber-700/25';

  const statusLabel = (status: AttendanceStatus) =>
    formatDomainStatusLabel(status, lang);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-burgundy-900 to-burgundy-950 p-5 text-parchment-50 shadow-md flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sacredGold-400">
          <CalendarCheck className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-serif text-xl sm:text-3xl font-bold">
            {t('My Attendance History', 'የእኔ የመገኘት መዝገብ')}
          </h1>
          <p className="text-xs text-parchment-200/85 mt-0.5">
            {t(
              'Monthly Zikr Tera attendance log for your account',
              'በየወሩ የዝክረ ተራ ጉባኤ መገኘት ታሪክዎ',
            )}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-6 shadow-sm">
        {loading ? (
          <p className="text-sm text-ink-700">
            {t('Loading attendance records...', 'የመገኘት መዝገብ በመጫን ላይ...')}
          </p>
        ) : records.length === 0 ? (
          <p className="text-sm text-ink-700">
            {t(
              'No attendance records have been logged for your account yet.',
              'እስካሁን የተመዘገበ የመገኘት ታሪክ የለም።',
            )}
          </p>
        ) : (
          <>
            <div className="sm:hidden space-y-2.5">
              {records.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-parchment-300 bg-parchment-50 p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-burgundy-900">
                      {formatLocalizedEthiopianDate(
                        {
                          ethiopianYear: r.zikrTera.ethiopianYear,
                          ethiopianMonth: r.zikrTera.ethiopianMonth,
                          ethiopianDay: r.zikrTera.scheduledEthiopianDay,
                        },
                        lang,
                      )}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${badgeColor(
                        r.status,
                      )}`}
                    >
                      {statusLabel(r.status)}
                    </span>
                  </div>
                  <p className="text-ink-700">{r.zikrTera.gregorianIsoDate}</p>
                  {r.notes && <p className="text-ink-800">{r.notes}</p>}
                </div>
              ))}
            </div>

            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-parchment-300 text-xs uppercase text-ink-700">
                    <th className="py-2">{t('Ethiopian Date', 'የኢትዮጵያ ቀን')}</th>
                    <th className="py-2">{t('Gregorian Date', 'የፈረንጆች ቀን')}</th>
                    <th className="py-2">{t('Status', 'ሁኔታ')}</th>
                    <th className="py-2">{t('Notes', 'ማስታወሻ')}</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r) => (
                    <tr
                      key={r.id}
                      className="border-b border-parchment-200 last:border-0"
                    >
                      <td className="py-3 font-medium">
                        {formatLocalizedEthiopianDate(
                          {
                            ethiopianYear: r.zikrTera.ethiopianYear,
                            ethiopianMonth: r.zikrTera.ethiopianMonth,
                            ethiopianDay: r.zikrTera.scheduledEthiopianDay,
                          },
                          lang,
                        )}
                      </td>
                      <td className="py-3">{r.zikrTera.gregorianIsoDate}</td>
                      <td className="py-3">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${badgeColor(
                            r.status,
                          )}`}
                        >
                          {statusLabel(r.status)}
                        </span>
                      </td>
                      <td className="py-3 text-ink-700">{r.notes ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

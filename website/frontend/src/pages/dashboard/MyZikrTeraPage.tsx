import { useEffect, useState } from 'react';
import { CalendarCheck2, CheckCircle2 } from 'lucide-react';
import {
  formatDeaconName,
  formatDomainStatusLabel,
  formatLocalizedEthiopianDate,
  stripDeaconTitlePrefix,
} from '@mahbere/shared';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { EthiopianCalendarGrid } from '../../components/EthiopianCalendarGrid';
import { deaconApi, type ZikrTeraEventDto } from '../../lib/api';

export function MyZikrTeraPage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const [events, setEvents] = useState<ZikrTeraEventDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    deaconApi
      .getZikrTeraSchedule()
      .then((res) => setEvents(res.events))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-burgundy-900 to-burgundy-950 p-5 text-parchment-50 shadow-md flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sacredGold-400">
          <CalendarCheck2 className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-serif text-xl sm:text-3xl font-bold">
            {t('Monthly Zikr Tera Schedule', 'ወርሃዊ የዝክረ ተራ መርሐ ግብር')}
          </h1>
          <p className="text-xs text-parchment-200/85 mt-0.5">
            {t(
              'Confirmed monthly gatherings and assigned 3 serving deacons',
              'የተረጋገጡ ወርሃዊ የዝክረ ተራ ቀናት እና የተመደቡ 3 ዲያቆናት',
            )}
          </p>
        </div>
      </div>

      <EthiopianCalendarGrid
        events={events}
        currentUserId={user?.id}
      />

      <div className="space-y-4">
        {loading ? (
          <div className="rounded-2xl border border-parchment-300 bg-white p-6 text-sm">
            {t('Loading Zikr Tera schedule...', 'የዝክረ ተራ መርሐ ግብር በመጫን ላይ...')}
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-parchment-300 bg-white p-6 text-sm text-ink-700">
            {t(
              'No confirmed Zikr Tera schedules available yet.',
              'እስካሁን የተረጋገጠ የዝክረ ተራ መርሐ ግብር የለም።',
            )}
          </div>
        ) : (
          events.map((ev) => {
            const isAssigned =
              ev.isCurrentUserAssigned ??
              ev.assignments.some((a) => a.deaconId === user?.id);

            return (
              <div
                key={ev.id}
                className={`rounded-2xl border p-4 sm:p-6 shadow-sm ${
                  isAssigned
                    ? 'border-olive-700/60 bg-olive-800/5'
                    : 'border-parchment-300 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-serif text-xl sm:text-2xl font-bold text-burgundy-900">
                      {formatLocalizedEthiopianDate(
                        {
                          ethiopianYear: ev.ethiopianYear,
                          ethiopianMonth: ev.ethiopianMonth,
                          ethiopianDay: ev.scheduledEthiopianDay,
                        },
                        lang,
                      )}
                    </h2>
                    <p className="text-xs text-ink-700 mt-0.5">
                      {t('Sunday:', 'እሑድ፦')}{' '}
                      <strong>{ev.gregorianIsoDate}</strong> ·{' '}
                      {t('Status:', 'ሁኔታ፦')}{' '}
                      <strong>{formatDomainStatusLabel(ev.status, lang)}</strong>
                    </p>
                  </div>
                  {isAssigned && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-olive-800 px-3.5 py-1 text-xs font-semibold text-white shadow-xs">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t('Assigned to You', 'የእርስዎ ተራ')}
                    </span>
                  )}
                </div>

                <div className="mt-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-ink-700 mb-2">
                    {t('Assigned Deacons (3)', 'የተመደቡት 3 ዲያቆናት')}
                  </p>
                  {ev.assignments.length === 0 ? (
                    <p className="text-xs text-ink-700">
                      {t(
                        'Deacons have not been assigned yet.',
                        'ዲያቆናት እስካሁን አልተመደቡም።',
                      )}
                    </p>
                  ) : (
                    <div className="grid gap-3 grid-cols-1 md:grid-cols-3">
                      {ev.assignments.map((a) => {
                        const isSelf = a.deaconId === user?.id;
                        const primaryName = formatDeaconName(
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
                          stripDeaconTitlePrefix(primaryName, [
                            a.deacon.title,
                            a.deacon.titleAm,
                          ]) || primaryName
                        ).slice(0, 1);

                        return (
                          <div
                            key={a.id}
                            className={`rounded-xl border p-3 flex items-center gap-3 ${
                              isSelf
                                ? 'border-olive-700/50 bg-white shadow-xs'
                                : 'border-parchment-300 bg-parchment-50'
                            }`}
                          >
                            {a.deacon.avatarUrl ? (
                              <img
                                src={a.deacon.avatarUrl}
                                alt={primaryName}
                                className="h-10 w-10 rounded-full object-cover border border-sacredGold-500/40 shrink-0"
                              />
                            ) : (
                              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-burgundy-800 text-sacredGold-400 font-serif text-sm font-bold shrink-0">
                                {initial}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold text-sacredGold-600">
                                {t(`Deacon #${a.slotNumber}`, `ዲያቆን #${a.slotNumber}`)}
                              </p>
                              <p className="text-xs font-semibold text-burgundy-900 truncate">
                                {primaryName}
                              </p>
                              {(a.deacon.publicTitleAm || a.deacon.publicTitle) && (
                                <p className="text-[11px] text-olive-800 font-medium truncate">
                                  {lang === 'am'
                                    ? a.deacon.publicTitleAm || a.deacon.publicTitle
                                    : a.deacon.publicTitle || a.deacon.publicTitleAm}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

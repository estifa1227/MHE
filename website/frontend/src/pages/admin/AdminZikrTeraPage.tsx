import { useEffect, useMemo, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import {
  calculateZikrTeraDate,
  formatDeaconName,
  formatDomainStatusLabel,
  formatEthiopianDateLocalized,
  formatIsoToEthiopian,
  formatLocalizedEthiopianDate,
  getCurrentEthiopianDateInAddisAbaba,
  type ZikrTeraStatus,
} from '@mahbere/shared';
import { useLanguage } from '../../i18n/LanguageContext';
import { EthiopianCalendarGrid } from '../../components/EthiopianCalendarGrid';
import { EthiopianDatePicker } from '../../components/EthiopianDatePicker';
import {
  adminApi,
  ApiClientError,
  zikrTeraApi,
  type AuditLogDto,
  type AuthUserProfile,
  type ZikrTeraEventDto,
} from '../../lib/api';

export function AdminZikrTeraPage() {
  const { lang, t } = useLanguage();
  const todayEc = getCurrentEthiopianDateInAddisAbaba();
  const [events, setEvents] = useState<ZikrTeraEventDto[]>([]);
  const [approvedDeacons, setApprovedDeacons] = useState<AuthUserProfile[]>([]);
  const [ethYear, setEthYear] = useState(todayEc.year);
  const [ethMonth, setEthMonth] = useState(Math.min(12, Math.max(1, todayEc.month)));
  const [notes, setNotes] = useState('');
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [slots, setSlots] = useState<[string, string, string]>(['', '', '']);
  const [history, setHistory] = useState<AuditLogDto[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(() => {
    try {
      return calculateZikrTeraDate(ethYear, ethMonth);
    } catch {
      return null;
    }
  }, [ethYear, ethMonth]);

  const loadAll = async () => {
    const [zRes, dRes] = await Promise.all([
      zikrTeraApi.list(),
      adminApi.getDeacons('APPROVED'),
    ]);
    setEvents(zRes.events);
    setApprovedDeacons(dRes.deacons);
    if (!selectedEventId && zRes.events[0]) {
      setSelectedEventId(zRes.events[0].id);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  useEffect(() => {
    if (!selectedEventId) return;
    const ev = events.find((e) => e.id === selectedEventId);
    if (ev) {
      setSlots([
        ev.assignments[0]?.deaconId ?? '',
        ev.assignments[1]?.deaconId ?? '',
        ev.assignments[2]?.deaconId ?? '',
      ]);
    }
    zikrTeraApi
      .getHistory(selectedEventId)
      .then((res) => setHistory(res.auditLogs))
      .catch(() => setHistory([]));
  }, [selectedEventId, events]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const res = await zikrTeraApi.create({
        ethiopianYear: ethYear,
        ethiopianMonth: ethMonth,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      setNotes('');
      setSelectedEventId(res.event.id);
      setMessage(
        t('Monthly Zikr Tera created.', 'ወርሃዊ የዝክረ ተራ መርሐ ግብር ተፈጥሯል።'),
      );
      await loadAll();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Creation failed.', 'መፍጠር አልተሳካም።'),
      );
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEventId) return;
    setError(null);
    setMessage(null);
    if (slots.some((s) => !s) || new Set(slots).size !== 3) {
      setError(
        t(
          'You must select exactly 3 distinct approved deacons.',
          '3 የተለያዩ የጸደቁ ዲያቆናትን መምረጥ አለብዎት።',
        ),
      );
      return;
    }
    try {
      await zikrTeraApi.assign(selectedEventId, {
        deaconIds: slots,
        confirm: true,
      });
      setMessage(
        t(
          '3 deacons assigned & Zikr Tera confirmed for Telegram dispatch.',
          '3 ዲያቆናት ተመድበዋል፤ ዝክረ ተራውም ለቴሌግራም ማሳወቂያ ተረጋግጧል።',
        ),
      );
      await loadAll();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Assignment failed.', 'ምደባው አልተሳካም።'),
      );
    }
  };

  const handleStatusChange = async (id: string, status: ZikrTeraStatus) => {
    setError(null);
    setMessage(null);
    try {
      await zikrTeraApi.updateStatus(id, { status });
      const statusText = formatDomainStatusLabel(status, lang);
      setMessage(
        t(
          `Zikr Tera status updated to ${statusText}.`,
          `የዝክረ ተራ ሁኔታ ወደ ${statusText} ተቀይሯል።`,
        ),
      );
      await loadAll();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Status update failed.', 'ሁኔታውን መቀየር አልተሳካም።'),
      );
    }
  };

  const handleDeleteEvent = async (ev: ZikrTeraEventDto) => {
    const label = formatLocalizedEthiopianDate(
      {
        ethiopianYear: ev.ethiopianYear,
        ethiopianMonth: ev.ethiopianMonth,
      },
      lang,
    );
    if (
      !window.confirm(
        t(
          `Delete Zikr Tera for ${label}?`,
          `የ${label}ን የዝክረ ተራ መርሐ ግብር ይሰርዙ?`,
        ),
      )
    ) {
      return;
    }
    setError(null);
    setMessage(null);
    try {
      await zikrTeraApi.delete(ev.id);
      if (selectedEventId === ev.id) {
        setSelectedEventId('');
      }
      setMessage(t('Zikr Tera gathering deleted.', 'የዝክረ ተራ ጉባኤ ተሰርዟል።'));
      await loadAll();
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
          <CalendarClock className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-serif text-xl sm:text-3xl font-bold">
            {t('Monthly Zikr Tera Scheduler & 3-Deacon Assignment', 'ወርሃዊ የዝክረ ተራ መርሐ ግብር እና የ3 ዲያቆናት ምደባ')}
          </h1>
          <p className="text-xs text-parchment-200/85 mt-0.5">
            {t(
              'Create monthly gatherings, assign 3 serving deacons, and dispatch alerts',
              'ወርሃዊ ዝክረ ተራ ያዘጋጁ፣ 3 አገልጋይ ዲያቆናትን ይመድቡ እና ማሳወቂያ ይላኩ',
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

      {/* Create Monthly Gathering */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm space-y-4"
      >
        <h2 className="font-serif text-2xl font-bold text-burgundy-900">
          {t(
            'Create Monthly Gathering (17th Reference → First Sunday ≥ 17th)',
            'ወርሃዊ ጉባኤ ፍጠር (ከ17 ጀምሮ ቀጣዩ እሑድ)',
          )}
        </h2>

        <div className="grid gap-4 sm:grid-cols-3 items-start">
          <div className="sm:col-span-2">
            <EthiopianDatePicker
              label={t('Ethiopian Month & Year (Meskerem – Nehase)', 'የኢትዮጵያ ወር እና ዓ.ም. (መስከረም – ነሐሴ)')}
              year={ethYear}
              month={ethMonth}
              showDay={false}
              allowPagume={false}
              showGregorianHint={false}
              onChange={(next) => {
                setEthYear(next.year);
                setEthMonth(next.month);
              }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">
              {t('Notes (Optional)', 'ማስታወሻ (አማራጭ)')}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full min-h-[42px] rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
          </div>
        </div>

        {preview && (
          <div className="rounded-xl bg-parchment-100 border border-parchment-200 p-4 text-xs sm:text-sm text-burgundy-900">
            {t('Calculated Sunday Date:', 'የተሰላው የእሑድ ቀን፦')}{' '}
            <strong>
              {formatEthiopianDateLocalized(preview.scheduledEthiopianDate, lang, {
                includeWeekday: true,
                useGeez: lang === 'am',
              })}
            </strong>{' '}
            ({formatEthiopianDateLocalized(preview.scheduledEthiopianDate, lang)}) ·{' '}
            <span className="font-mono">{preview.gregorianIsoDate}</span>
          </div>
        )}

        <button
          type="submit"
          className="rounded-xl bg-burgundy-800 px-5 py-2 text-sm font-semibold text-parchment-50 hover:bg-burgundy-900"
        >
          {t('Create Zikr Tera Gathering', 'የዝክረ ተራ ጉባኤ ፍጠር')}
        </button>
      </form>

      {/* Assign 3 Deacons */}
      <form
        onSubmit={handleAssign}
        className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm space-y-4"
      >
        <h2 className="font-serif text-2xl font-bold text-burgundy-900">
          {t(
            'Assign Exactly 3 Approved Deacons & Confirm',
            '3 የጸደቁ ዲያቆናትን መድብ እና አረጋግጥ',
          )}
        </h2>

        <div>
          <label className="block text-xs font-semibold">
            {t('Select Gathering', 'ጉባኤ ይምረጡ')}
          </label>
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="mt-1 w-full max-w-lg rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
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

        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <div key={idx}>
              <label className="block text-xs font-semibold">
                {t(`Deacon Slot #${idx + 1}`, `ዲያቆን #${idx + 1}`)}
              </label>
              <select
                value={slots[idx]}
                onChange={(e) => {
                  const next: [string, string, string] = [...slots] as [
                    string,
                    string,
                    string,
                  ];
                  next[idx] = e.target.value;
                  setSlots(next);
                }}
                className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">
                  {t('-- Select Approved Deacon --', '-- የጸደቀ ዲያቆን ይምረጡ --')}
                </option>
                {approvedDeacons.map((d) => (
                  <option key={d.id} value={d.id}>
                    {formatDeaconName(d.fullName, d.fullNameAm, {
                      title: d.title,
                      titleAm: d.titleAm,
                      role: d.role,
                      lang,
                    })}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={!selectedEventId}
          className="rounded-xl bg-olive-800 px-5 py-2 text-sm font-semibold text-parchment-50 hover:bg-olive-900 disabled:opacity-60"
        >
          {t('Confirm & Save 3 Assignments', '3ቱን ምደባዎች አረጋግጥና አስቀምጥ')}
        </button>

        {history.length > 0 && (
          <div className="pt-4 border-t border-parchment-200">
            <p className="text-xs font-bold uppercase text-ink-700 mb-2">
              {t('Assignment & Status Audit History', 'የምደባ እና የሁኔታ ለውጥ ታሪክ')}
            </p>
            <ul className="space-y-1.5 text-xs text-ink-700">
              {history.map((h) => (
                <li key={h.id}>
                  <span className="font-semibold text-burgundy-900">
                    {h.action}
                  </span>{' '}
                  {t('by', 'በ')} {h.actor?.fullName ?? t('System', 'ሲስተም')}{' '}
                  {t('on', 'ቀን')} {formatIsoToEthiopian(h.createdAt, lang)}
                </li>
              ))}
            </ul>
          </div>
        )}
      </form>

      <EthiopianCalendarGrid
        events={events}
        initialYear={ethYear}
        initialMonth={ethMonth}
        onSelectEvent={(ev) => setSelectedEventId(ev.id)}
      />

      {/* Manage & Delete Gatherings */}
      <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 sm:p-6 shadow-sm">
        <h2 className="font-serif text-2xl font-bold text-burgundy-900 mb-4">
          {t('All Monthly Zikr Tera Gatherings', 'ሁሉም ወርሃዊ የዝክረ ተራ ጉባኤዎች')}
        </h2>

        <div className="sm:hidden space-y-3">
          {events.map((ev) => (
            <div
              key={ev.id}
              className="rounded-xl border border-parchment-300 bg-white p-4 space-y-3 text-xs"
            >
              <div>
                <p className="font-semibold text-sm text-burgundy-900">
                  {formatLocalizedEthiopianDate(
                    {
                      ethiopianYear: ev.ethiopianYear,
                      ethiopianMonth: ev.ethiopianMonth,
                      ethiopianDay: ev.scheduledEthiopianDay,
                    },
                    lang,
                  )}
                </p>
                <p className="text-ink-700">
                  {t('Sunday:', 'እሑድ፦')} {ev.gregorianIsoDate}
                </p>
              </div>
              <p className="text-ink-800">
                <strong>{t('Deacons:', 'ዲያቆናት፦')}</strong>{' '}
                {ev.assignments.length > 0
                  ? ev.assignments
                      .map((a) =>
                        formatDeaconName(
                          a.deacon.fullName,
                          a.deacon.fullNameAm,
                          {
                            title: a.deacon.title,
                            titleAm: a.deacon.titleAm,
                            role: a.deacon.role,
                            lang,
                          },
                        ),
                      )
                      .join(lang === 'am' ? '፣ ' : ', ')
                  : t('Unassigned', 'አልተመደቡም')}
              </p>
              <div className="flex items-center gap-2">
                <select
                  value={ev.status}
                  onChange={(e) =>
                    void handleStatusChange(
                      ev.id,
                      e.target.value as ZikrTeraStatus,
                    )
                  }
                  className="min-h-[44px] flex-1 rounded-xl border border-parchment-300 bg-parchment-50 px-3 py-2 text-xs font-semibold"
                >
                  <option value="DRAFT">{formatDomainStatusLabel('DRAFT', lang)}</option>
                  <option value="CONFIRMED">{formatDomainStatusLabel('CONFIRMED', lang)}</option>
                  <option value="COMPLETED">{formatDomainStatusLabel('COMPLETED', lang)}</option>
                  <option value="CANCELLED">{formatDomainStatusLabel('CANCELLED', lang)}</option>
                </select>
                <button
                  type="button"
                  onClick={() => void handleDeleteEvent(ev)}
                  className="min-h-[44px] rounded-xl bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800"
                >
                  {t('Delete', 'ሰርዝ')}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-parchment-300 text-xs uppercase text-ink-700">
              <th className="py-2">{t('Ethiopian Date', 'የኢትዮጵያ ቀን')}</th>
              <th className="py-2">{t('Gregorian Sunday', 'የፈረንጆች እሑድ')}</th>
              <th className="py-2">{t('Assigned (3)', 'የተመደቡት (3)')}</th>
              <th className="py-2">{t('Status', 'ሁኔታ')}</th>
              <th className="py-2">{t('Actions', 'እርምጃ')}</th>
            </tr>
          </thead>
          <tbody>
            {events.map((ev) => (
              <tr key={ev.id} className="border-b border-parchment-200 last:border-0">
                <td className="py-2.5 font-medium">
                  {formatLocalizedEthiopianDate(
                    {
                      ethiopianYear: ev.ethiopianYear,
                      ethiopianMonth: ev.ethiopianMonth,
                      ethiopianDay: ev.scheduledEthiopianDay,
                    },
                    lang,
                  )}
                </td>
                <td className="py-2.5">{ev.gregorianIsoDate}</td>
                <td className="py-2.5">
                  {ev.assignments.length > 0
                    ? ev.assignments
                        .map((a) =>
                          formatDeaconName(
                            a.deacon.fullName,
                            a.deacon.fullNameAm,
                            {
                              title: a.deacon.title,
                              titleAm: a.deacon.titleAm,
                              role: a.deacon.role,
                              lang,
                            },
                          ),
                        )
                        .join(lang === 'am' ? '፣ ' : ', ')
                    : t('Unassigned', 'አልተመደቡም')}
                </td>
                <td className="py-2.5">
                  <select
                    value={ev.status}
                    onChange={(e) =>
                      void handleStatusChange(
                        ev.id,
                        e.target.value as ZikrTeraStatus,
                      )
                    }
                    className="rounded-lg border border-parchment-300 bg-white px-2 py-1 text-xs font-semibold"
                  >
                    <option value="DRAFT">{formatDomainStatusLabel('DRAFT', lang)}</option>
                    <option value="CONFIRMED">{formatDomainStatusLabel('CONFIRMED', lang)}</option>
                    <option value="COMPLETED">{formatDomainStatusLabel('COMPLETED', lang)}</option>
                    <option value="CANCELLED">{formatDomainStatusLabel('CANCELLED', lang)}</option>
                  </select>
                </td>
                <td className="py-2.5">
                  <button
                    type="button"
                    onClick={() => void handleDeleteEvent(ev)}
                    className="rounded-lg bg-red-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-800"
                  >
                    {t('Delete', 'ሰርዝ')}
                  </button>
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

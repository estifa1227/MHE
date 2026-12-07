import { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Coins,
  History,
  RotateCcw,
  UserPlus,
  XCircle,
} from 'lucide-react';
import {
  formatDeaconName,
  formatDomainStatusLabel,
  getCurrentEthiopianDateInAddisAbaba,
  type YearlyCommitteeRole,
  type YearlyCommitteeStatus,
} from '@mahbere/shared';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  adminApi,
  ApiClientError,
  type AuthUserProfile,
  type YearlyCommitteeAssignmentDto,
} from '../../lib/api';

function roleLabel(role: YearlyCommitteeRole, t: (en: string, am: string) => string) {
  return role === 'FINANCE_CONTROLLER'
    ? t('Finance & Mewacho Controller', 'የገንዘብ እና መዋጮ ተቆጣጣሪ')
    : t('Attendance Controller', 'የመገኘት እና ክትትል ተቆጣጣሪ');
}

function statusPill(status: YearlyCommitteeStatus, lang: 'en' | 'am') {
  const label = formatDomainStatusLabel(status, lang);
  if (status === 'ACTIVE') {
    return {
      label,
      cls: 'bg-olive-800/15 text-olive-800 border-olive-700/30',
    };
  }
  if (status === 'COMPLETED') {
    return {
      label,
      cls: 'bg-parchment-200 text-ink-800 border-parchment-300',
    };
  }
  return {
    label,
    cls: 'bg-red-100 text-red-800 border-red-700/25',
  };
}

export function AdminCommitteePage() {
  const { lang, t } = useLanguage();
  const currentEthYear = getCurrentEthiopianDateInAddisAbaba().year;

  const [selectedYear, setSelectedYear] = useState(currentEthYear);
  const [deacons, setDeacons] = useState<AuthUserProfile[]>([]);
  const [assignments, setAssignments] = useState<YearlyCommitteeAssignmentDto[]>(
    [],
  );
  const [userId, setUserId] = useState('');
  const [committeeRole, setCommitteeRole] =
    useState<YearlyCommitteeRole>('FINANCE_CONTROLLER');
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dRes, cRes] = await Promise.all([
        adminApi.getDeacons('APPROVED'),
        adminApi.getCommittee(),
      ]);
      setDeacons(dRes.deacons);
      setAssignments(cRes.assignments);
      if (!userId && dRes.deacons[0]) {
        setUserId(dRes.deacons[0].id);
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Unable to load committee assignments.', 'የዓመቱ ኃላፊዎችን መጫን አልተቻለም።'),
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await adminApi.assignCommittee({
        userId,
        ethiopianYear: selectedYear,
        committeeRole,
        notes: notes.trim() || null,
      });
      setNotes('');
      setMessage(
        t(
          `Assigned ${roleLabel(committeeRole, t)} for ${selectedYear} E.C.`,
          `ለ${selectedYear} ዓ.ም. ${roleLabel(committeeRole, t)} ተመድቧል።`,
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

  const handleStatusUpdate = async (
    id: string,
    status: YearlyCommitteeStatus,
  ) => {
    setError(null);
    setMessage(null);
    try {
      await adminApi.updateCommitteeStatus(id, { status });
      const statusLabel = formatDomainStatusLabel(status, lang);
      setMessage(
        t(
          `Term status updated to ${statusLabel}.`,
          `የአገልግሎት ሁኔታ ወደ ${statusLabel} ተቀይሯል።`,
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

  const activeForYear = assignments.filter(
    (a) => a.ethiopianYear === selectedYear && a.status === 'ACTIVE',
  );
  const archiveRows = assignments.filter(
    (a) => !(a.ethiopianYear === selectedYear && a.status === 'ACTIVE'),
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-burgundy-900 to-burgundy-950 p-5 text-parchment-50 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sacredGold-400">
            <Award className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-serif text-xl sm:text-3xl font-bold">
              {t('Yearly Committee Roles', 'የዓመቱ የአገልግሎት ክፍል ምደባ')}
            </h1>
            <p className="text-xs text-parchment-200/85 mt-0.5">
              {t(
                'Appoint annual Finance & Mewacho Controllers or Attendance Controllers by Ethiopian year',
                'በየዓመቱ የሚመረጡ የገንዘብ እና መዋጮ ወይም የመገኘት ተቆጣጣሪ ዲያቆናትን ይመድቡ',
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-parchment-100">
            {t('Term Year:', 'ዓ.ም.፦')}
          </label>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="min-h-[42px] rounded-xl border border-white/25 bg-white text-ink-900 px-3 py-1.5 text-sm font-bold"
          >
            {[currentEthYear - 1, currentEthYear, currentEthYear + 1].map(
              (yr) => (
                <option key={yr} value={yr}>
                  {t(`${yr} E.C.`, `${yr} ዓ.ም.`)}
                </option>
              ),
            )}
          </select>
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

      {/* Assign Yearly Committee Member Form */}
      <form
        onSubmit={handleAssign}
        className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-6 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2">
          <UserPlus className="h-5 w-5 text-sacredGold-600" />
          <h2 className="font-serif text-xl font-bold text-burgundy-900">
            {t(
              `Appoint Committee Controller for ${selectedYear} E.C.`,
              `ለ${selectedYear} ዓ.ም. የክፍል ኃላፊ መድብ`,
            )}
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-ink-800">
              {t('Approved Mahbere Member', 'የጸደቀ የማኅበር አባል')}
            </label>
            <select
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              required
              className="mt-1 w-full min-h-[44px] rounded-xl border border-parchment-300 bg-parchment-50 px-3 py-2 text-sm"
            >
              <option value="">
                {t('-- Select Member --', '-- አባል ይምረጡ --')}
              </option>
              {deacons.map((d) => (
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

          <div>
            <label className="block text-xs font-semibold text-ink-800">
              {t('Yearly Committee Role', 'የዓመቱ የአገልግሎት ኃላፊነት')}
            </label>
            <select
              value={committeeRole}
              onChange={(e) =>
                setCommitteeRole(e.target.value as YearlyCommitteeRole)
              }
              className="mt-1 w-full min-h-[44px] rounded-xl border border-parchment-300 bg-parchment-50 px-3 py-2 text-sm font-semibold"
            >
              <option value="FINANCE_CONTROLLER">
                {t('Finance & Mewacho Controller', 'የገንዘብ እና መዋጮ ተቆጣጣሪ')}
              </option>
              <option value="ATTENDANCE_CONTROLLER">
                {t('Attendance Controller', 'የመገኘት እና ክትትል ተቆጣጣሪ')}
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-800">
              {t('Assembly / Election Note (Optional)', 'የጠቅላላ ጉባኤ / ምርጫ ማስታወሻ')}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t(
                'e.g. Elected at 2019 annual assembly',
                'ለምሳሌ፦ በ2019 ዓ.ም. ጠቅላላ ጉባኤ የተመረጠ',
              )}
              className="mt-1 w-full min-h-[44px] rounded-xl border border-parchment-300 bg-parchment-50 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full sm:w-auto min-h-[44px] rounded-xl bg-burgundy-800 px-5 py-2.5 text-sm font-semibold text-parchment-50 hover:bg-burgundy-900"
        >
          {t('Assign Committee Role', 'የዓመቱን ኃላፊነት መድብ')}
        </button>
      </form>

      {/* Active Controllers for Selected Year */}
      <div className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-6 shadow-sm space-y-4">
        <h2 className="font-serif text-xl font-bold text-burgundy-900">
          {t(
            `Active ${selectedYear} E.C. Committee Controllers (${activeForYear.length})`,
            `የ${selectedYear} ዓ.ም. ንቁ የክፍል ኃላፊዎች (${activeForYear.length})`,
          )}
        </h2>

        {loading ? (
          <p className="text-sm text-ink-700">
            {t('Loading committee roles...', 'የኃላፊዎች ዝርዝር በመጫን ላይ...')}
          </p>
        ) : activeForYear.length === 0 ? (
          <p className="text-sm text-ink-700">
            {t(
              `No active committee controllers assigned for ${selectedYear} E.C. yet.`,
              `ለ${selectedYear} ዓ.ም. እስካሁን የተመደበ የክፍል ኃላፊ የለም።`,
            )}
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {activeForYear.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-parchment-300 bg-parchment-50 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-burgundy-800 text-sacredGold-400">
                      {a.committeeRole === 'FINANCE_CONTROLLER' ? (
                        <Coins className="h-5 w-5" />
                      ) : (
                        <ClipboardCheck className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-burgundy-900 truncate">
                        {formatDeaconName(a.user.fullName, a.user.fullNameAm, {
                          title: a.user.title,
                          titleAm: a.user.titleAm,
                          role: a.user.role,
                          lang,
                        })}
                      </p>
                      <p className="text-xs font-semibold text-olive-800 truncate">
                        {roleLabel(a.committeeRole, t)}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-olive-700/30 bg-olive-800/15 px-2.5 py-0.5 text-[10px] font-bold text-olive-800">
                    {t(`${a.ethiopianYear} E.C.`, `${a.ethiopianYear} ዓ.ም.`)}
                  </span>
                </div>

                {a.notes && (
                  <p className="text-xs text-ink-700">{a.notes}</p>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleStatusUpdate(a.id, 'COMPLETED')}
                    className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-parchment-300 bg-white px-3 py-1.5 text-xs font-semibold text-ink-800 hover:bg-parchment-100"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-olive-800" />
                    {t('End Term', 'ጊዜውን አጠናቅ')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleStatusUpdate(a.id, 'REVOKED')}
                    className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-red-100 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-200"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    {t('Revoke', 'አንሳ')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Yearly History Archive */}
      <div className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-sacredGold-600" />
          <h2 className="font-serif text-xl font-bold text-burgundy-900">
            {t('Yearly History Archive', 'የዓመታዊ ኃላፊዎች ታሪክ መዝገብ')} ({archiveRows.length})
          </h2>
        </div>

        {archiveRows.length === 0 ? (
          <p className="text-sm text-ink-700">
            {t('No past or completed term records yet.', 'እስካሁን የተጠናቀቀ ወይም ያለፈ ዓመት መዝገብ የለም።')}
          </p>
        ) : (
          <>
            <div className="sm:hidden space-y-2.5">
              {archiveRows.map((a) => {
                const pill = statusPill(a.status, lang);
                return (
                  <div
                    key={a.id}
                    className="rounded-xl border border-parchment-300 bg-parchment-50 p-3.5 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-burgundy-900">
                        {formatDeaconName(a.user.fullName, a.user.fullNameAm, {
                          title: a.user.title,
                          titleAm: a.user.titleAm,
                          role: a.user.role,
                          lang,
                        })}{' '}
                        · {t(`${a.ethiopianYear} E.C.`, `${a.ethiopianYear} ዓ.ም.`)}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${pill.cls}`}
                      >
                        {pill.label}
                      </span>
                    </div>
                    <p className="text-ink-700">{roleLabel(a.committeeRole, t)}</p>
                    {a.ethiopianYear === selectedYear && (
                      <button
                        type="button"
                        onClick={() => void handleStatusUpdate(a.id, 'ACTIVE')}
                        className="min-h-[40px] w-full inline-flex items-center justify-center gap-1 rounded-xl border border-olive-700/30 bg-white px-3 py-1.5 font-semibold text-olive-800"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {t('Reactivate Term', 'እንደገና አንቃ')}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-parchment-300 text-xs uppercase text-ink-700">
                    <th className="py-2">{t('Year', 'ዓ.ም.')}</th>
                    <th className="py-2">{t('Member', 'አባል')}</th>
                    <th className="py-2">{t('Role', 'ኃላፊነት')}</th>
                    <th className="py-2">{t('Status', 'ሁኔታ')}</th>
                    <th className="py-2">{t('Notes', 'ማስታወሻ')}</th>
                    <th className="py-2">{t('Action', 'እርምጃ')}</th>
                  </tr>
                </thead>
                <tbody>
                  {archiveRows.map((a) => {
                    const pill = statusPill(a.status, lang);
                    return (
                      <tr
                        key={a.id}
                        className="border-b border-parchment-200 last:border-0"
                      >
                        <td className="py-2.5 font-semibold">
                          {t(`${a.ethiopianYear} E.C.`, `${a.ethiopianYear} ዓ.ም.`)}
                        </td>
                        <td className="py-2.5">
                          {formatDeaconName(a.user.fullName, a.user.fullNameAm, {
                            title: a.user.title,
                            titleAm: a.user.titleAm,
                            role: a.user.role,
                            lang,
                          })}
                        </td>
                        <td className="py-2.5 text-xs">{roleLabel(a.committeeRole, t)}</td>
                        <td className="py-2.5">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold ${pill.cls}`}
                          >
                            {pill.label}
                          </span>
                        </td>
                        <td className="py-2.5 text-xs text-ink-700">
                          {a.notes ?? '—'}
                        </td>
                        <td className="py-2.5">
                          {a.ethiopianYear === selectedYear && (
                            <button
                              type="button"
                              onClick={() => void handleStatusUpdate(a.id, 'ACTIVE')}
                              className="text-xs font-semibold text-olive-800 hover:underline"
                            >
                              {t('Reactivate', 'እንደገና አንቃ')}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { UserCheck } from 'lucide-react';
import {
  formatDeaconName,
  formatDomainStatusLabel,
  formatRoleLabel,
  type AccountStatus,
} from '@mahbere/shared';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { adminApi, ApiClientError, type AuthUserProfile } from '../../lib/api';

export function AdminDeaconsPage() {
  const { user: currentUser } = useAuth();
  const { lang, t } = useLanguage();
  const [deacons, setDeacons] = useState<AuthUserProfile[]>([]);
  const [filter, setFilter] = useState<AccountStatus | 'ALL'>('ALL');
  const [curating, setCurating] = useState<AuthUserProfile | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDeacons = async () => {
    const res = await adminApi.getDeacons(filter === 'ALL' ? undefined : filter);
    setDeacons(res.deacons);
  };

  useEffect(() => {
    void loadDeacons();
  }, [filter]);

  const handleReview = async (
    id: string,
    action: 'APPROVE' | 'REJECT' | 'SUSPEND',
    role?: 'DEACON' | 'ATTENDANCE_OFFICER' | 'ADMIN',
  ) => {
    setError(null);
    setMessage(null);
    try {
      await adminApi.reviewDeacon(id, { action, role });
      const actionLabel =
        action === 'APPROVE'
          ? t('Approved', 'ጸድቋል')
          : action === 'REJECT'
            ? t('Rejected', 'ውድቅ ተደርጓል')
            : t('Suspended', 'ታግዷል');
      setMessage(
        t(
          `Deacon status updated (${actionLabel}).`,
          `የዲያቆኑ ሁኔታ ተዘምኗል (${actionLabel})።`,
        ),
      );
      await loadDeacons();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Action failed.', 'ተግባሩ አልተሳካም።'),
      );
    }
  };

  const handleCurationSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!curating) return;
    setError(null);
    setMessage(null);
    try {
      await adminApi.curateDeacon(curating.id, {
        isPublicProfileVisible: Boolean(curating.isPublicProfileVisible),
        publicTitle: curating.publicTitle || null,
        publicTitleAm: curating.publicTitleAm || null,
        publicBio: curating.publicBio || null,
        publicBioAm: curating.publicBioAm || null,
        publicAchievements: curating.publicAchievements || null,
        publicAchievementsAm: curating.publicAchievementsAm || null,
        serviceStartYear: curating.serviceStartYear || null,
      });
      setCurating(null);
      setMessage(
        t('Public profile curation saved.', 'የሕዝብ መገለጫው ተቀምጧል።'),
      );
      await loadDeacons();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Save failed.', 'ማስቀመጥ አልተሳካም።'),
      );
    }
  };

  const handleDeleteDeacon = async (deacon: AuthUserProfile) => {
    const displayName = formatDeaconName(deacon.fullName, deacon.fullNameAm, {
      title: deacon.title,
      titleAm: deacon.titleAm,
      role: deacon.role,
      lang,
    });
    if (
      !window.confirm(
        t(
          `Permanently delete ${displayName} (${deacon.email}) and all related records?`,
          `${displayName} (${deacon.email}) እና ተያያዥ መረጃዎችን እስከመጨረሻው ይሰርዙ?`,
        ),
      )
    ) {
      return;
    }
    setError(null);
    setMessage(null);
    try {
      await adminApi.deleteDeacon(deacon.id);
      setMessage(
        t(
          `Deleted deacon account: ${displayName}.`,
          `የዲያቆን መለያ ተሰርዟል፦ ${displayName}።`,
        ),
      );
      await loadDeacons();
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
      <div className="rounded-2xl bg-gradient-to-r from-burgundy-900 to-burgundy-950 p-5 text-parchment-50 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sacredGold-400">
            <UserCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-serif text-xl sm:text-3xl font-bold">
              {t('Deacon Review & Public Curation', 'የዲያቆናት ማጽደቂያ እና የሕዝብ መገለጫ')}
            </h1>
            <p className="text-xs text-parchment-200/85 mt-0.5">
              {t(
                'Approve registrations, assign attendance officers, and curate public bios',
                'አዳዲስ ምዝገባዎችን ያጽድቁ፣ የክትትል ተቆጣጣሪ ይምረጡ እና የሕዝብ መገለጫ ያዘጋጁ',
              )}
            </p>
          </div>
        </div>

        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as AccountStatus | 'ALL')}
          className="min-h-[44px] rounded-xl border border-parchment-300 bg-white text-ink-900 px-3 py-2 text-sm font-semibold"
        >
          <option value="ALL">{t('All Statuses', 'ሁሉም ሁኔታዎች')}</option>
          <option value="PENDING">{formatDomainStatusLabel('PENDING', lang)}</option>
          <option value="APPROVED">{formatDomainStatusLabel('APPROVED', lang)}</option>
          <option value="REJECTED">{formatDomainStatusLabel('REJECTED', lang)}</option>
          <option value="SUSPENDED">{formatDomainStatusLabel('SUSPENDED', lang)}</option>
        </select>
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

      {curating && (
        <form
          onSubmit={handleCurationSave}
          className="rounded-2xl border border-sacredGold-500/50 bg-parchment-50 p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-bold text-burgundy-900">
              {t('Curate Public Profile:', 'የሕዝብ መገለጫ አዘጋጅ፦')}{' '}
              {formatDeaconName(curating.fullName, curating.fullNameAm, {
                title: curating.title,
                titleAm: curating.titleAm,
                role: curating.role,
                lang,
              })}
            </h2>
            <button
              type="button"
              onClick={() => setCurating(null)}
              className="text-xs font-semibold text-ink-700 hover:underline"
            >
              {t('Cancel', 'ሰርዝ')}
            </button>
          </div>

          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={Boolean(curating.isPublicProfileVisible)}
              onChange={(e) =>
                setCurating({
                  ...curating,
                  isPublicProfileVisible: e.target.checked,
                })
              }
              className="h-4 w-4 accent-burgundy-800"
            />
            {t(
              'Visible on Public Website ("Our Deacons")',
              'በሕዝብ ድረ-ገጽ («ዲያቆናቶቻችን») ላይ ይታይ',
            )}
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              placeholder={t('Public Title (English)', 'የአገልግሎት ኃላፊነት (እንግሊዝኛ)')}
              value={curating.publicTitle ?? ''}
              onChange={(e) =>
                setCurating({ ...curating, publicTitle: e.target.value })
              }
              className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder={t('Public Title (Amharic)', 'የአገልግሎት ኃላፊነት (አማርኛ)')}
              value={curating.publicTitleAm ?? ''}
              onChange={(e) =>
                setCurating({ ...curating, publicTitleAm: e.target.value })
              }
              className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              placeholder={t('Public Bio (English)', 'የአገልግሎት መግለጫ (እንግሊዝኛ)')}
              value={curating.publicBio ?? ''}
              onChange={(e) =>
                setCurating({ ...curating, publicBio: e.target.value })
              }
              className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              placeholder={t('Public Bio (Amharic)', 'የሕይወት/አገልግሎት መግለጫ (አማርኛ)')}
              value={curating.publicBioAm ?? ''}
              onChange={(e) =>
                setCurating({ ...curating, publicBioAm: e.target.value })
              }
              className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              placeholder={t('Public Achievements (English)', 'የአገልግሎት ስኬቶች (እንግሊዝኛ)')}
              value={curating.publicAchievements ?? ''}
              onChange={(e) =>
                setCurating({ ...curating, publicAchievements: e.target.value })
              }
              className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              placeholder={t('Public Achievements (Amharic)', 'የአገልግሎት ስኬቶች (አማርኛ)')}
              value={curating.publicAchievementsAm ?? ''}
              onChange={(e) =>
                setCurating({
                  ...curating,
                  publicAchievementsAm: e.target.value,
                })
              }
              className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            className="rounded-xl bg-burgundy-800 px-5 py-2 text-sm font-semibold text-parchment-50 hover:bg-burgundy-900"
          >
            {t('Save Public Curation', 'የሕዝብ መገለጫ አስቀምጥ')}
          </button>
        </form>
      )}

      {/* Mobile Stacked Cards (< sm) */}
      <div className="sm:hidden space-y-3">
        {deacons.map((d) => (
          <div
            key={d.id}
            className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 shadow-sm space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-burgundy-900 break-words">
                  {formatDeaconName(d.fullName, d.fullNameAm, {
                    title: d.title,
                    titleAm: d.titleAm,
                    role: d.role,
                    lang,
                  })}
                </p>
                <p className="text-xs text-ink-700 break-all">{d.email}</p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  d.status === 'APPROVED'
                    ? 'bg-olive-800/15 text-olive-800'
                    : d.status === 'PENDING'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-red-100 text-red-800'
                }`}
              >
                {formatDomainStatusLabel(d.status, lang)}
              </span>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-700">
              <span>
                {t('Role:', 'ሚና፦')} <strong>{formatRoleLabel(d.role, lang)}</strong>
              </span>
              <span>
                {t('Telegram:', 'ቴሌግራም፦')}{' '}
                <strong>
                  {d.telegramLink?.isActive
                    ? t('Linked', 'ተገናኝቷል')
                    : t('Unlinked', 'አልተገናኘም')}
                </strong>
              </span>
              <span>
                {t('Public:', 'በሕዝብ ገጽ፦')}{' '}
                <strong>
                  {d.isPublicProfileVisible
                    ? t('Visible', 'ይታያል')
                    : t('Hidden', 'የተደበቀ')}
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              {d.status !== 'APPROVED' && (
                <button
                  type="button"
                  onClick={() => void handleReview(d.id, 'APPROVE', 'DEACON')}
                  className="min-h-[44px] rounded-xl bg-olive-800 px-3 py-2 text-xs font-semibold text-white"
                >
                  {t('Approve', 'አጽድቅ')}
                </button>
              )}
              {d.status === 'APPROVED' && (
                <>
                  <button
                    type="button"
                    onClick={() => setCurating(d)}
                    className="min-h-[44px] rounded-xl border border-burgundy-800 bg-white px-3 py-2 text-xs font-semibold text-burgundy-800"
                  >
                    {t('Curate', 'መገለጫ')}
                  </button>
                  {d.id !== currentUser?.id && d.role !== 'ADMIN' && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleReview(
                          d.id,
                          'APPROVE',
                          d.role === 'ATTENDANCE_OFFICER'
                            ? 'DEACON'
                            : 'ATTENDANCE_OFFICER',
                        )
                      }
                      className="min-h-[44px] rounded-xl border border-parchment-300 bg-white px-3 py-2 text-xs font-semibold"
                    >
                      {d.role === 'ATTENDANCE_OFFICER'
                        ? t('Set Deacon', 'ዲያቆን አድርግ')
                        : t('Make Officer', 'ተቆጣጣሪ አድርግ')}
                    </button>
                  )}
                  {d.id !== currentUser?.id && (
                    <button
                      type="button"
                      onClick={() => void handleReview(d.id, 'SUSPEND')}
                      className="min-h-[44px] rounded-xl bg-red-100 px-3 py-2 text-xs font-semibold text-red-800"
                    >
                      {t('Suspend', 'አግድ')}
                    </button>
                  )}
                </>
              )}
              {d.status === 'PENDING' && (
                <button
                  type="button"
                  onClick={() => void handleReview(d.id, 'REJECT')}
                  className="min-h-[44px] rounded-xl bg-red-100 px-3 py-2 text-xs font-semibold text-red-800"
                >
                  {t('Reject', 'ውድቅ አድርግ')}
                </button>
              )}
              {d.id !== currentUser?.id && (
                <button
                  type="button"
                  onClick={() => void handleDeleteDeacon(d)}
                  className="min-h-[44px] rounded-xl bg-red-700 px-3 py-2 text-xs font-semibold text-white hover:bg-red-800"
                >
                  {t('Delete', 'ሰርዝ')}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table (>= sm) */}
      <div className="hidden sm:block rounded-2xl border border-parchment-300 bg-parchment-50 p-4 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-parchment-300 text-xs uppercase text-ink-700">
              <th className="py-2 px-2">{t('Member', 'አባል')}</th>
              <th className="py-2 px-2">{t('Role / Status', 'ሚና / ሁኔታ')}</th>
              <th className="py-2 px-2">{t('Telegram', 'ቴሌግራም')}</th>
              <th className="py-2 px-2">{t('Public', 'በሕዝብ ገጽ')}</th>
              <th className="py-2 px-2">{t('Actions', 'እርምጃዎች')}</th>
            </tr>
          </thead>
          <tbody>
            {deacons.map((d) => (
              <tr key={d.id} className="border-b border-parchment-200 last:border-0">
                <td className="py-3 px-2">
                  <p className="font-semibold text-burgundy-900">
                    {formatDeaconName(d.fullName, d.fullNameAm, {
                      title: d.title,
                      titleAm: d.titleAm,
                      role: d.role,
                      lang,
                    })}
                  </p>
                  <p className="text-xs text-ink-700">{d.email}</p>
                </td>
                <td className="py-3 px-2 text-xs">
                  <span className="font-semibold">{formatRoleLabel(d.role, lang)}</span> ·{' '}
                  <span
                    className={
                      d.status === 'APPROVED'
                        ? 'text-olive-800 font-bold'
                        : d.status === 'PENDING'
                          ? 'text-amber-700 font-bold'
                          : 'text-red-700 font-bold'
                    }
                  >
                    {formatDomainStatusLabel(d.status, lang)}
                  </span>
                </td>
                <td className="py-3 px-2 text-xs">
                  {d.telegramLink?.isActive
                    ? t('Linked', 'ተገናኝቷል')
                    : t('Unlinked', 'አልተገናኘም')}
                </td>
                <td className="py-3 px-2 text-xs">
                  {d.isPublicProfileVisible
                    ? t('Visible', 'ይታያል')
                    : t('Hidden', 'የተደበቀ')}
                </td>
                <td className="py-3 px-2">
                  <div className="flex flex-wrap gap-1.5">
                    {d.status !== 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => void handleReview(d.id, 'APPROVE', 'DEACON')}
                        className="rounded-lg bg-olive-800 px-2.5 py-1 text-xs font-semibold text-white"
                      >
                        {t('Approve', 'አጽድቅ')}
                      </button>
                    )}
                    {d.status === 'APPROVED' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setCurating(d)}
                          className="rounded-lg border border-burgundy-800 px-2.5 py-1 text-xs font-semibold text-burgundy-800"
                        >
                          {t('Curate', 'መገለጫ')}
                        </button>
                        {d.id !== currentUser?.id && d.role !== 'ADMIN' && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleReview(
                                d.id,
                                'APPROVE',
                                d.role === 'ATTENDANCE_OFFICER'
                                  ? 'DEACON'
                                  : 'ATTENDANCE_OFFICER',
                              )
                            }
                            className="rounded-lg border border-parchment-300 bg-white px-2.5 py-1 text-xs font-semibold"
                          >
                            {d.role === 'ATTENDANCE_OFFICER'
                              ? t('Set Deacon', 'ዲያቆን አድርግ')
                              : t('Make Officer', 'ተቆጣጣሪ አድርግ')}
                          </button>
                        )}
                        {d.id !== currentUser?.id && (
                          <button
                            type="button"
                            onClick={() => void handleReview(d.id, 'SUSPEND')}
                            className="rounded-lg bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-800"
                          >
                            {t('Suspend', 'አግድ')}
                          </button>
                        )}
                      </>
                    )}
                    {d.status === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() => void handleReview(d.id, 'REJECT')}
                        className="rounded-lg bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-800"
                      >
                        {t('Reject', 'ውድቅ አድርግ')}
                      </button>
                    )}
                    {d.id !== currentUser?.id && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteDeacon(d)}
                        className="rounded-lg bg-red-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-800"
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
  );
}

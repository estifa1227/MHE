import { useEffect, useState } from 'react';
import { BellRing, RefreshCw, Send } from 'lucide-react';
import { formatDeaconName, formatDomainStatusLabel } from '@mahbere/shared';
import { useLanguage } from '../../i18n/LanguageContext';
import { MewachoSettingsCard } from '../../components/MewachoSettingsCard';
import {
  adminApi,
  ApiClientError,
  telegramApi,
  type AuthUserProfile,
  type NotificationLogDto,
} from '../../lib/api';

export function AdminNotificationsPage() {
  const { lang, t } = useLanguage();
  const [logs, setLogs] = useState<NotificationLogDto[]>([]);
  const [deacons, setDeacons] = useState<AuthUserProfile[]>([]);
  const [reminderDaysInput, setReminderDaysInput] = useState('3, 1');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Test Notification form
  const [targetUserId, setTargetUserId] = useState<string>('');
  const [titleEn, setTitleEn] = useState(
    'Test Notification — Mahbere Estifanos',
  );
  const [titleAm, setTitleAm] = useState('የሙከራ መልእክት — ማኅበረ እስጢፋኖስ');
  const [bodyEn, setBodyEn] = useState(
    'This is a test notification verifying In-App and Telegram delivery.',
  );
  const [bodyAm, setBodyAm] = useState(
    'ይህ የውስጥ መተግበሪያ እና የቴሌግራም ማሳወቂያ መልእክት በትክክል መድረሱን ለመፈተሽ የተላከ የሙከራ መልእክት ነው።',
  );
  const [testResult, setTestResult] = useState<string | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const [sendingTest, setSendingTest] = useState(false);

  const loadAll = async () => {
    const [nRes, sRes, dRes] = await Promise.all([
      telegramApi.getNotificationLogs(),
      adminApi.getSettings(),
      adminApi.getDeacons('APPROVED'),
    ]);
    setLogs(nRes.logs);
    setDeacons(dRes.deacons);
    const reminderSetting = sRes.settings.find(
      (s) => s.key === 'zikr_tera_reminder_days',
    );
    if (reminderSetting && Array.isArray(reminderSetting.value)) {
      setReminderDaysInput((reminderSetting.value as number[]).join(', '));
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const saveReminderSetting = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    const parsed = reminderDaysInput
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 0);

    await adminApi.updateSetting(
      'zikr_tera_reminder_days',
      parsed,
      'Days before scheduled Zikr Tera to send Telegram reminders',
    );
    setSavedMsg(
      t(
        'Reminder timing intervals updated.',
        'የማስታወሻ ቀናት ቅንብር ተዘምኗል።',
      ),
    );
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestResult(null);
    setTestError(null);
    setSendingTest(true);
    try {
      const res = await adminApi.sendTestNotification({
        ...(targetUserId ? { targetUserId } : {}),
        titleEn,
        titleAm,
        bodyEn,
        bodyAm,
      });
      setTestResult(
        t(
          `Sent! In-app notifications created: ${res.createdInAppCount}. Queued for Telegram delivery: ${res.linkedTelegramTargets} linked member(s)${
            res.skippedUnlinkedCount > 0
              ? `, ${res.skippedUnlinkedCount} unlinked (skipped Telegram)`
              : ''
          }. Refresh logs in ~5 seconds to verify SENT status.`,
          `ተልኳል! የተፈጠሩ የውስጥ ማሳወቂያዎች፦ ${res.createdInAppCount}። ለቴሌግራም የተላኩ፦ ${res.linkedTelegramTargets} የተገናኙ አባላት${
            res.skippedUnlinkedCount > 0
              ? `፣ ${res.skippedUnlinkedCount} ቴሌግራም ያላገናኙ`
              : ''
          }። ሁኔታውን ለማየት ከጥቂት ሰከንዶች በኋላ መዝገቡን ያድሱ።`,
        ),
      );
      await loadAll();
    } catch (err) {
      setTestError(
        err instanceof ApiClientError
          ? err.message
          : t(
              'Failed to send test notification.',
              'የሙከራ ማሳወቂያውን መላክ አልተሳካም።',
            ),
      );
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-burgundy-900 to-burgundy-950 p-5 text-parchment-50 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sacredGold-400">
            <Send className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-serif text-xl sm:text-3xl font-bold">
              {t('Telegram & Notification Center', 'የቴሌግራም እና የማሳወቂያ ማዕከል')}
            </h1>
            <p className="text-xs text-parchment-200/85 mt-0.5">
              {t(
                'Send live test notifications, adjust reminder days, and inspect delivery logs',
                'የሙከራ መልእክት ይላኩ፣ የማስታወሻ ቀናትን ያስተካክሉ እና የመላኪያ መዝገብን ይመልከቱ',
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-sacredGold-500 px-4 py-2 text-xs font-bold text-burgundy-950 hover:bg-sacredGold-400 shrink-0"
        >
          <RefreshCw className="h-4 w-4" />
          {t('Refresh Logs', 'መዝገብ አድስ')}
        </button>
      </div>

      {/* Send Test Notification (In-App + Telegram) */}
      <form
        onSubmit={handleSendTest}
        className="rounded-2xl border border-sacredGold-500/50 bg-white p-4 sm:p-6 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2">
          <BellRing className="h-5 w-5 text-sacredGold-600 shrink-0" />
          <h2 className="font-serif text-xl font-bold text-burgundy-900">
            {t('Send Test Notification (In-App + Telegram)', 'የሙከራ ማሳወቂያ ላክ (ውስጥ + ቴሌግራም)')}
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-ink-800">
              {t('Recipient', 'ተቀባይ')}
            </label>
            <select
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value="">
                {t(
                  `All Approved Members (${deacons.length})`,
                  `ሁሉም የጸደቁ አባላት (${deacons.length})`,
                )}
              </option>
              {deacons.map((d) => (
                <option key={d.id} value={d.id}>
                  {formatDeaconName(d.fullName, d.fullNameAm, {
                    title: d.title,
                    titleAm: d.titleAm,
                    role: d.role,
                    lang,
                  })}{' '}
                  ({d.email}) —{' '}
                  {d.telegramLink?.isActive
                    ? t('Telegram Linked', 'ቴሌግራም ተገናኝቷል')
                    : t('Not Linked', 'አልተገናኘም')}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-800">
              {t('Title (English)', 'ርዕስ (በእንግሊዝኛ)')}
            </label>
            <input
              type="text"
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              required
              className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-800">
              {t(
                'Title (Amharic — sent to Telegram & In-App)',
                'ርዕስ (በአማርኛ — ለቴሌግራም እና ለውስጥ መተግበሪያ)',
              )}
            </label>
            <input
              type="text"
              value={titleAm}
              onChange={(e) => setTitleAm(e.target.value)}
              required
              className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-800">
              {t('Body (English — In-App)', 'ዋና መልእክት (በእንግሊዝኛ)')}
            </label>
            <input
              type="text"
              value={bodyEn}
              onChange={(e) => setBodyEn(e.target.value)}
              required
              className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-800">
            {t(
              'Message Body (Amharic — Telegram & In-App)',
              'ዋና መልእክት (በአማርኛ — ለቴሌግራም እና ለውስጥ መተግበሪያ)',
            )}
          </label>
          <textarea
            rows={2}
            value={bodyAm}
            onChange={(e) => setBodyAm(e.target.value)}
            required
            className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
          />
        </div>

        {testResult && (
          <div className="rounded-xl border border-olive-700/40 bg-olive-800/10 px-4 py-2.5 text-xs font-semibold text-olive-900">
            {testResult}
          </div>
        )}
        {testError && (
          <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-800">
            {testError}
          </div>
        )}

        <button
          type="submit"
          disabled={sendingTest}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-burgundy-800 px-5 py-2.5 text-sm font-semibold text-parchment-50 hover:bg-burgundy-900 disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          {sendingTest
            ? t('Sending...', 'በመላክ ላይ...')
            : t('Send Test Notification', 'የሙከራ ማሳወቂያ ላክ')}
        </button>
      </form>

      <form
        onSubmit={saveReminderSetting}
        className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm space-y-3"
      >
        <h2 className="font-serif text-xl font-bold text-burgundy-900">
          {t(
            'Scheduled Reminder Offsets (Days Before Zikr Tera)',
            'የማስታወሻ ቀናት (ከዝክረ ተራ በፊት ያሉ ቀናት)',
          )}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={reminderDaysInput}
            onChange={(e) => setReminderDaysInput(e.target.value)}
            className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            placeholder="3, 1"
          />
          <button
            type="submit"
            className="min-h-[44px] rounded-xl bg-burgundy-800 px-4 py-2 text-sm font-semibold text-parchment-50"
          >
            {t('Save Settings', 'ቅንብር አስቀምጥ')}
          </button>
        </div>
      {savedMsg && (
          <p className="text-xs font-semibold text-olive-800">{savedMsg}</p>
        )}
      </form>

      <MewachoSettingsCard />

      <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 sm:p-6 shadow-sm">
        <h2 className="font-serif text-xl font-bold text-burgundy-900 mb-3">
          {t('Notification Delivery Status', 'የማሳወቂያ መድረስ ሁኔታ')} ({logs.length})
        </h2>
        <div className="sm:hidden space-y-2.5">
          {logs.map((l) => (
            <div
              key={l.id}
              className="rounded-xl border border-parchment-300 bg-white p-3.5 text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-burgundy-900">
                  {formatDeaconName(l.user.fullName, l.user.fullNameAm, {
                    lang,
                  })}
                </span>
                <span
                  className={`font-bold ${
                    l.status === 'SENT'
                      ? 'text-olive-800'
                      : l.status === 'FAILED'
                        ? 'text-red-700'
                        : 'text-amber-700'
                  }`}
                >
                  {formatDomainStatusLabel(l.status, lang)}
                </span>
              </div>
              <p className="text-ink-700">
                {l.type} · {l.createdAt.slice(0, 19).replace('T', ' ')}
              </p>
              {(l.errorReason || l.messagePreview) && (
                <p className="text-ink-800 break-words">
                  {l.errorReason || l.messagePreview}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-parchment-300 text-xs uppercase text-ink-700">
                <th className="py-2">{t('Recipient', 'ተቀባይ')}</th>
                <th className="py-2">{t('Type', 'ዓይነት')}</th>
                <th className="py-2">{t('Status', 'ሁኔታ')}</th>
                <th className="py-2">{t('Details / Error', 'ዝርዝር / ስህተት')}</th>
                <th className="py-2">{t('Timestamp', 'ሰዓት')}</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b border-parchment-200 last:border-0">
                  <td className="py-2.5 font-medium">
                    {formatDeaconName(l.user.fullName, l.user.fullNameAm, {
                      lang,
                    })}
                  </td>
                  <td className="py-2.5">{l.type}</td>
                  <td className="py-2.5 font-bold">
                    <span
                      className={
                        l.status === 'SENT'
                          ? 'text-olive-800'
                          : l.status === 'FAILED'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }
                    >
                      {formatDomainStatusLabel(l.status, lang)}
                    </span>
                  </td>
                  <td className="py-2.5 text-ink-700">
                    {l.errorReason || l.messagePreview || '—'}
                  </td>
                  <td className="py-2.5 text-ink-700">
                    {l.createdAt.slice(0, 19).replace('T', ' ')}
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

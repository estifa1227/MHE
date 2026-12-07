import { useEffect, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  adminFinanceApi,
  ApiClientError,
  type MewachoSettingsDto,
} from '../lib/api';

export function MewachoSettingsCard({
  onSaved,
}: {
  onSaved?: (settings: MewachoSettingsDto) => void;
}) {
  const { t } = useLanguage();
  const [dueDay, setDueDay] = useState(17);
  const [monthlyAmountEtb, setMonthlyAmountEtb] = useState(250);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    adminFinanceApi
      .getSettings()
      .then((res) => {
        setDueDay(res.settings.mewachoDueEthiopianDay);
        setMonthlyAmountEtb(res.settings.mewachoMonthlyAmountEtb);
        setReminderEnabled(res.settings.mewachoReminderEnabled);
      })
      .catch(() => {
        // Fallback defaults already initialized
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setErrorMsg(null);
    try {
      const payload: MewachoSettingsDto = {
        mewachoDueEthiopianDay: Number(dueDay),
        mewachoMonthlyAmountEtb: Number(monthlyAmountEtb),
        mewachoReminderEnabled: reminderEnabled,
      };
      const res = await adminFinanceApi.updateSettings(payload);
      setSavedMsg(
        t(
          'Mewacho settings updated successfully.',
          'የመዋጮ ቅንብሮች በተሳካ ሁኔታ ተዘምነዋል።',
        ),
      );
      onSaved?.(res.settings);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : t('Failed to save settings.', 'ቅንብሮችን ማስቀመጥ አልተሳካም።'),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 sm:p-6 shadow-sm space-y-4 print:hidden"
    >
      <div className="flex items-center gap-2.5 text-burgundy-900">
        <SlidersHorizontal className="h-5 w-5 text-sacredGold-600 shrink-0" />
        <div>
          <h2 className="font-serif text-lg sm:text-xl font-bold">
            {t(
              'Monthly Mewacho Due Day & Reminder Settings',
              'የወርኃዊ መዋጮ የመክፈያ ቀን እና ማሳሰቢያ ቅንብሮች',
            )}
          </h2>
          <p className="text-xs text-ink-700">
            {t(
              'Configure expected monthly ETB contribution, Ethiopian due day (1–30), and automatic overdue reminders.',
              'ወርኃዊ የመዋጮ መጠን (በብር)፣ የኢትዮጵያ የመክፈያ ቀን (1–30) እና ራስ-ሰር የማሳሰቢያ መልእክቶችን ያስተካክሉ።',
            )}
          </p>
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-ink-700">
          {t('Loading settings...', 'ቅንብሮችን በመጫን ላይ...')}
        </p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-ink-800">
                {t('Ethiopian Due Day (1–30)', 'የኢትዮጵያ የመክፈያ ቀን (1–30)')}
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={dueDay}
                onChange={(e) => setDueDay(Number(e.target.value))}
                required
                className="mt-1 w-full min-h-[44px] rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-800">
                {t('Monthly Contribution (ETB)', 'ወርኃዊ መዋጮ መጠን (ብር)')}
              </label>
              <input
                type="number"
                min={1}
                value={monthlyAmountEtb}
                onChange={(e) => setMonthlyAmountEtb(Number(e.target.value))}
                required
                className="mt-1 w-full min-h-[44px] rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-end">
              <label className="flex items-center gap-2.5 min-h-[44px] w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-xs font-semibold text-burgundy-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                  className="h-4 w-4 accent-burgundy-800"
                />
                <span>
                  {t(
                    'Enable automatic overdue alerts',
                    'ራስ-ሰር ያልከፈሉ ማሳሰቢያ አንቃ',
                  )}
                </span>
              </label>
            </div>
          </div>

          {savedMsg && (
            <p className="text-xs font-semibold text-olive-800">{savedMsg}</p>
          )}
          {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}

          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] rounded-xl bg-burgundy-800 px-5 py-2 text-xs sm:text-sm font-semibold text-parchment-50 hover:bg-burgundy-900 disabled:opacity-60"
          >
            {saving
              ? t('Saving...', 'በማስቀመጥ ላይ...')
              : t('Save Mewacho Settings', 'የመዋጮ ቅንብር አስቀምጥ')}
          </button>
        </>
      )}
    </form>
  );
}

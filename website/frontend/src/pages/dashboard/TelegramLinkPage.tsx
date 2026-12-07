import { useState } from 'react';
import { MAHBERE_BRANDING } from '@mahbere/shared';
import { CheckCircle2, KeyRound, Send, Unlink } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { ApiClientError, telegramApi } from '../../lib/api';

export function TelegramLinkPage() {
  const { user, refreshProfile } = useAuth();
  const { lang, t } = useLanguage();
  const [linkCode, setLinkCode] = useState<{ code: string; expiresAt: string } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const generateCode = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await telegramApi.generateLinkCode();
      setLinkCode(res);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Could not generate link code.', 'የማገናኛ ኮድ መፍጠር አልተቻለም።'),
      );
    } finally {
      setBusy(false);
    }
  };

  const unlinkTelegram = async () => {
    setBusy(true);
    setError(null);
    try {
      await telegramApi.unlink();
      setLinkCode(null);
      await refreshProfile();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Unlink failed.', 'ግንኙነቱን ማቋረጥ አልተቻለም።'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-burgundy-900 to-burgundy-950 p-5 text-parchment-50 shadow-md flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sacredGold-400">
          <Send className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-serif text-xl sm:text-3xl font-bold">
            {t('Telegram Bot Integration', 'የቴሌግራም ቦት ማገናኛ')}
          </h1>
          <p className="text-xs text-parchment-200/85 mt-0.5">
            {t(
              'Receive Zikr Tera schedules & reminders in Amharic on Telegram',
              'የዝክረ ተራ መርሐ ግብር እና ማሳወቂያዎችን በአማርኛ በቴሌግራም ይቀበሉ',
            )}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-burgundy-800 text-sacredGold-400">
              <Send className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-burgundy-900">
                {t('Link Status:', 'የግንኙነት ሁኔታ፦')}{' '}
                {user?.telegramLink?.isActive ? (
                  <span className="text-olive-800">
                    {t('Linked', 'ተገናኝቷል')}
                  </span>
                ) : (
                  <span className="text-amber-700">
                    {t('Not Linked', 'አልተገናኘም')}
                  </span>
                )}
              </p>
              {user?.telegramLink?.linkedAt && (
                <p className="text-xs text-ink-700">
                  {t('Linked on', 'የተገናኘበት ቀን፦')}{' '}
                  {user.telegramLink.linkedAt.slice(0, 10)}
                </p>
              )}
            </div>
          </div>

          {user?.telegramLink?.isActive && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void unlinkTelegram()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-800 hover:bg-red-100"
            >
              <Unlink className="h-3.5 w-3.5" />
              {t('Unlink Telegram', 'ቴሌግራምን አላቅ')}
            </button>
          )}
        </div>

        <div className="rounded-xl bg-parchment-50 border border-parchment-200 p-4 text-sm text-ink-800 space-y-2">
          <p className="font-semibold text-burgundy-900">
            {t('How to link securely:', 'በደህንነት እንዴት ማገናኘት ይቻላል፦')}
          </p>
          <ol className="list-decimal list-inside space-y-1.5 text-xs sm:text-sm">
            <li>
              {t(
                'Click "Generate Single-Use Code" below to create a 10-minute verification code.',
                'ከታች ያለውን «የማገናኛ ኮድ ፍጠር» ቁልፍ በመጫን የ10 ደቂቃ ኮድ ያውጡ።',
              )}
            </li>
            <li>
              {t(
                `Open the ${MAHBERE_BRANDING.fullNameEn} Telegram bot.`,
                `የ${MAHBERE_BRANDING.fullNameAm} ቴሌግራም ቦትን ይክፈቱ።`,
              )}
            </li>
            <li>
              {t('Send ', 'ለቦቱ ')}
              <code className="rounded bg-parchment-200 px-1.5 py-0.5 font-mono">
                {lang === 'am' ? '/link <የእርስዎ-ኮድ>' : '/link YOUR-CODE'}
              </code>
              {t(' to the bot.', ' የሚለውን መልእክት ይላኩ።')}
            </li>
          </ol>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void generateCode()}
          className="w-full sm:w-auto inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-burgundy-800 px-5 py-2.5 text-sm font-semibold text-parchment-50 hover:bg-burgundy-900 disabled:opacity-60"
        >
          <KeyRound className="h-4 w-4" />
          {t('Generate Single-Use Code', 'የማገናኛ ኮድ ፍጠር')}
        </button>

        {linkCode && (
          <div className="rounded-xl border border-olive-700/40 bg-olive-800/10 p-5 space-y-2">
            <div className="flex items-center gap-2 text-olive-900 font-semibold text-sm">
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {t(
                  'Single-Use Verification Code Generated',
                  'አንድ ጊዜ የሚያገለግል የማረጋገጫ ኮድ ተፈጥሯል',
                )}
              </span>
            </div>
            <p className="font-mono text-2xl font-bold tracking-widest text-burgundy-900">
              {linkCode.code}
            </p>
            <p className="text-xs text-ink-700">
              {t('Command to send in Telegram:', 'በቴሌግራም የሚላክ ትእዛዝ፦')}{' '}
              <code className="rounded bg-white px-2 py-0.5 font-mono">
                /link {linkCode.code}
              </code>
            </p>
            <p className="text-xs text-ink-700">
              {t('Expires at:', 'የሚያበቃበት ሰዓት፦')}{' '}
              {new Date(linkCode.expiresAt).toLocaleTimeString(
                lang === 'am' ? 'am-ET' : 'en-US',
              )}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

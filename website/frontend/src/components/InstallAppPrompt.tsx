import { useState } from 'react';
import { Download, Info, Share, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { usePwaInstall } from '../hooks/usePwaInstall';

const DISMISS_KEY = 'mahbere_pwa_install_dismissed';

export function InstallAppPrompt() {
  const { t } = useLanguage();
  const {
    canPromptInstall,
    isIosSafari,
    isAndroidFirefox,
    dismissFirefoxTip,
    isInstallAvailable,
    promptInstall,
  } = usePwaInstall();
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(DISMISS_KEY) === '1',
  );

  if (dismissed || !isInstallAvailable) {
    return null;
  }

  const handleDismiss = () => {
    if (isAndroidFirefox && !canPromptInstall) {
      dismissFirefoxTip();
    } else {
      localStorage.setItem(DISMISS_KEY, '1');
    }
    setDismissed(true);
  };

  return (
    <div className="fixed bottom-20 lg:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-40 rounded-2xl border border-sacredGold-500/50 bg-burgundy-950/95 text-parchment-50 p-4 shadow-2xl backdrop-blur-md print:hidden">
      <div className="flex items-start gap-3">
        <img
          src="/icons/mahbere-logo.png"
          alt={t('Mahbere Estifanos Logo', 'የማኅበረ እስጢፋኖስ አርማ')}
          className="h-11 w-11 rounded-full object-cover border border-[#B8860B] bg-white shrink-0"
        />
        <div className="flex-1 min-w-0">
          <p className="font-serif text-sm font-bold text-sacredGold-300">
            {t('Install Mahbere Estifanos App', 'የማኅበረ እስጢፋኖስ መተግበሪያን ይጫኑ')}
          </p>
          {canPromptInstall ? (
            <p className="mt-0.5 text-xs text-parchment-200/90">
              {t(
                'Add to your home screen for quick full-screen access.',
                'በቀጥታ ከስልክዎ መነሻ ገጽ ለመክፈት እንደ መተግበሪያ ይጫኑት።',
              )}
            </p>
          ) : isIosSafari ? (
            <p className="mt-0.5 text-xs text-parchment-200/90 flex flex-wrap items-center gap-1">
              {t('Tap', 'ይንኩ')}{' '}
              <Share className="h-3.5 w-3.5 inline text-sacredGold-300" />{' '}
              {t(
                'then "Add to Home Screen".',
                'ከዚያ «ወደ መነሻ ገጽ አክል» የሚለውን ይምረጡ።',
              )}
            </p>
          ) : isAndroidFirefox ? (
            <p className="mt-0.5 text-xs leading-relaxed text-parchment-200/95 flex items-start gap-1.5">
              <Info className="h-3.5 w-3.5 mt-0.5 shrink-0 text-sacredGold-300" />
              <span>
                {t(
                  "For a full standalone app without a browser badge, open this link in Google Chrome and tap 'Install App'.",
                  'ያለ ብራውዘር ምልክት ሙሉ መተግበሪያ ለመጫን ይህን ሊንክ በጎግል ክሮም ከፍተው «መተግበሪያውን ይጫኑ» የሚለውን ይጫኑ።',
                )}
              </span>
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-parchment-200 hover:bg-white/10"
          aria-label={t('Dismiss', 'ዝጋ')}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {canPromptInstall && (
        <button
          type="button"
          onClick={() => void promptInstall()}
          className="mt-3 w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-sacredGold-500 px-4 py-2 text-xs font-bold text-burgundy-950 hover:bg-sacredGold-400"
        >
          <Download className="h-4 w-4" />
          {t('Install App', 'መተግበሪያውን ይጫኑ')}
        </button>
      )}
    </div>
  );
}

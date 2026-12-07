import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const FIREFOX_TIP_DISMISS_KEY = 'mahbere_pwa_firefox_tip_dismissed';
const FIREFOX_TIP_EVENT = 'mahbere-firefox-tip-dismissed';

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [isAndroidFirefox, setIsAndroidFirefox] = useState(false);
  const [firefoxTipDismissed, setFirefoxTipDismissed] = useState(
    () => localStorage.getItem(FIREFOX_TIP_DISMISS_KEY) === '1',
  );
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((navigator as { standalone?: boolean }).standalone);
    setIsStandalone(standalone);
    if (standalone) return;

    const ua = navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua) && !('MSStream' in window);
    const isSafari = /safari/.test(ua) && !/crios|fxios|edgios/.test(ua);
    if (isIos && isSafari) {
      setIsIosSafari(true);
    }

    if (/android/.test(ua) && /firefox/.test(ua)) {
      setIsAndroidFirefox(true);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsIosSafari(false);
      setIsAndroidFirefox(false);
      setIsStandalone(true);
    };

    const onFirefoxTipDismissed = () => {
      setFirefoxTipDismissed(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    window.addEventListener(FIREFOX_TIP_EVENT, onFirefoxTipDismissed);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
      window.removeEventListener(FIREFOX_TIP_EVENT, onFirefoxTipDismissed);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  const dismissFirefoxTip = useCallback(() => {
    localStorage.setItem(FIREFOX_TIP_DISMISS_KEY, '1');
    setFirefoxTipDismissed(true);
    window.dispatchEvent(new Event(FIREFOX_TIP_EVENT));
  }, []);

  const showAndroidFirefoxTip =
    isAndroidFirefox && !firefoxTipDismissed && !isStandalone;

  return {
    canPromptInstall: Boolean(deferredPrompt) && !isStandalone,
    isIosSafari: isIosSafari && !isStandalone,
    isAndroidFirefox: showAndroidFirefoxTip,
    dismissFirefoxTip,
    isInstallAvailable:
      (Boolean(deferredPrompt) || isIosSafari || showAndroidFirefoxTip) &&
      !isStandalone,
    isStandalone,
    promptInstall,
  };
}

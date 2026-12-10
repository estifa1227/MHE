import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const INSTALL_DISMISS_KEY = 'mahbere_pwa_install_dismissed';
const FIREFOX_TIP_DISMISS_KEY = 'mahbere_pwa_firefox_tip_dismissed';

let sharedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let listenersAttached = false;
const subscribers = new Set<() => void>();

function safeReadStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWriteStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage access errors in restricted browsing contexts
  }
}

function notifySubscribers(): void {
  for (const listener of subscribers) {
    listener();
  }
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const matchesStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  return (
    matchesStandalone ||
    Boolean((navigator as { standalone?: boolean }).standalone)
  );
}

export function processBeforeInstallPromptEvent(e: Event): boolean {
  if (detectStandalone() || safeReadStorage(INSTALL_DISMISS_KEY) === '1') {
    // Do not suppress browser-native install UI if the custom prompt was dismissed
    return false;
  }
  e.preventDefault();
  sharedDeferredPrompt = e as BeforeInstallPromptEvent;
  notifySubscribers();
  return true;
}

function onBeforeInstall(e: Event): void {
  processBeforeInstallPromptEvent(e);
}

export function getDeferredInstallPromptForTests(): BeforeInstallPromptEvent | null {
  return sharedDeferredPrompt;
}

export async function triggerInstallPrompt(): Promise<boolean> {
  const promptEvent = sharedDeferredPrompt;
  if (!promptEvent) return false;
  sharedDeferredPrompt = null;
  notifySubscribers();
  try {
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    return choice.outcome === 'accepted';
  } catch {
    return false;
  }
}

function onAppInstalled(): void {
  sharedDeferredPrompt = null;
  notifySubscribers();
}

function ensureGlobalListeners(): void {
  if (typeof window === 'undefined' || listenersAttached) return;
  listenersAttached = true;
  window.addEventListener('beforeinstallprompt', onBeforeInstall);
  window.addEventListener('appinstalled', onAppInstalled);
}

export function resetPwaInstallForTests(): void {
  if (typeof window !== 'undefined' && listenersAttached) {
    window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    window.removeEventListener('appinstalled', onAppInstalled);
  }
  listenersAttached = false;
  sharedDeferredPrompt = null;
  subscribers.clear();
}

export function usePwaInstall() {
  const [, setVersion] = useState(0);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [isAndroidFirefox, setIsAndroidFirefox] = useState(false);
  const [installDismissed, setInstallDismissed] = useState(
    () => safeReadStorage(INSTALL_DISMISS_KEY) === '1',
  );
  const [firefoxTipDismissed, setFirefoxTipDismissed] = useState(
    () => safeReadStorage(FIREFOX_TIP_DISMISS_KEY) === '1',
  );
  const [isStandalone, setIsStandalone] = useState(() => detectStandalone());

  useEffect(() => {
    const standalone = detectStandalone();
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

    ensureGlobalListeners();

    const sync = () => {
      setInstallDismissed(safeReadStorage(INSTALL_DISMISS_KEY) === '1');
      setFirefoxTipDismissed(safeReadStorage(FIREFOX_TIP_DISMISS_KEY) === '1');
      setIsStandalone(detectStandalone());
      setVersion((v) => v + 1);
    };
    subscribers.add(sync);

    return () => {
      subscribers.delete(sync);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<boolean> => {
    return triggerInstallPrompt();
  }, []);

  const dismissInstallPrompt = useCallback(() => {
    safeWriteStorage(INSTALL_DISMISS_KEY, '1');
    sharedDeferredPrompt = null;
    setInstallDismissed(true);
    notifySubscribers();
  }, []);

  const dismissFirefoxTip = useCallback(() => {
    safeWriteStorage(FIREFOX_TIP_DISMISS_KEY, '1');
    setFirefoxTipDismissed(true);
    notifySubscribers();
  }, []);

  const showAndroidFirefoxTip =
    isAndroidFirefox && !firefoxTipDismissed && !isStandalone;
  const canPromptInstall = Boolean(sharedDeferredPrompt) && !isStandalone;

  return {
    canPromptInstall,
    installDismissed,
    isIosSafari: isIosSafari && !isStandalone,
    isAndroidFirefox: showAndroidFirefoxTip,
    dismissInstallPrompt,
    dismissFirefoxTip,
    isInstallAvailable:
      !installDismissed &&
      !isStandalone &&
      (canPromptInstall || isIosSafari || showAndroidFirefoxTip),
    isStandalone,
    promptInstall,
  };
}

export const usePWAInstall = usePwaInstall;
export default usePwaInstall;

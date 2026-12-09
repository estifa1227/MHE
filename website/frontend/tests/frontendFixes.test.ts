import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../src/i18n/LanguageContext.js';
import {
  ThemeProvider,
  resolveInitialTheme,
} from '../src/context/ThemeContext.js';
import { ThemeToggleButton } from '../src/components/ThemeToggleButton.js';
import { SiteIdentityProvider } from '../src/context/SiteIdentityContext.js';
import { ErrorBoundary } from '../src/components/ErrorBoundary.js';
import { LiveEthiopianDateBadge } from '../src/components/LiveEthiopianDateBadge.js';
import { HomePage } from '../src/pages/public/HomePage.js';
import { DailyCalendarPage } from '../src/pages/public/DailyCalendarPage.js';
import {
  ApiClientError,
  apiRequest,
  authApi,
  publicApi,
  setAccessToken,
} from '../src/lib/api.js';
import {
  INSTALL_DISMISS_KEY,
  getDeferredInstallPromptForTests,
  processBeforeInstallPromptEvent,
  resetPwaInstallForTests,
  triggerInstallPrompt,
} from '../src/hooks/usePwaInstall.js';

const FRONTEND_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('Phase 7A.1 Frontend Live Crash, API, and PWA Regression Fixes', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setAccessToken(null);
    resetPwaInstallForTests();
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('window', {
      localStorage: storage,
      matchMedia: () => ({ matches: false }),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    resetPwaInstallForTests();
    vi.unstubAllGlobals();
  });

  it('rejects non-JSON HTML responses on 200 OK instead of returning {} and crashing UI', async () => {
    globalThis.fetch = vi.fn<typeof fetch>(async () =>
      new Response('<!doctype html><html><body>SPA fallback</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }),
    );

    const rejectPromise = publicApi.getDailyLiturgical();
    await expect(rejectPromise).rejects.toBeInstanceOf(ApiClientError);
    await expect(rejectPromise).rejects.toMatchObject({
      status: 502,
      code: 'INVALID_API_RESPONSE',
    });

    await expect(apiRequest('/public/overview')).rejects.toBeInstanceOf(
      ApiClientError,
    );
  });

  it('handles HTTP 405 on /api/auth/refresh cleanly and avoids retry crashes on 401', async () => {
    globalThis.fetch = vi.fn<typeof fetch>(async (url) => {
      if (String(url).includes('/api/auth/refresh')) {
        return new Response('', { status: 405 });
      }
      return new Response(JSON.stringify({ error: { message: 'Unauthorized' } }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    await expect(authApi.refresh()).rejects.toMatchObject({
      status: 405,
      code: 'METHOD_NOT_ALLOWED',
    });

    await expect(apiRequest('/auth/me')).rejects.toMatchObject({
      status: 401,
    });
  });

  it('renders HomePage, DailyCalendarPage, LiveEthiopianDateBadge, and ErrorBoundary safely without isPatronSaintDay crashes', () => {
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(
          LanguageProvider,
          null,
          createElement(
            SiteIdentityProvider,
            null,
            createElement(
              ErrorBoundary,
              null,
              createElement(LiveEthiopianDateBadge, { variant: 'card' }),
              createElement(HomePage),
              createElement(DailyCalendarPage),
            ),
          ),
        ),
      ),
    );

    expect(html).toContain('ማኅበረ እስጢፋኖስ');
    expect(html).not.toContain('Something went wrong');
  });

  it('replaces deprecated apple-mobile-web-app-capable meta tag with mobile-web-app-capable', () => {
    const indexHtml = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'index.html'),
      'utf8',
    );
    expect(indexHtml).not.toContain('apple-mobile-web-app-capable');
    expect(indexHtml).toContain('<meta name="mobile-web-app-capable" content="yes" />');
  });

  it('defers beforeinstallprompt only when not dismissed and invokes .prompt() only on user action', async () => {
    const promptFn = vi.fn(async () => {});
    const preventDefault1 = vi.fn();
    const evt1 = Object.assign(new Event('beforeinstallprompt'), {
      preventDefault: preventDefault1,
      prompt: promptFn,
      userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    });

    const intercepted = processBeforeInstallPromptEvent(evt1);
    expect(intercepted).toBe(true);
    expect(preventDefault1).toHaveBeenCalledTimes(1);
    expect(getDeferredInstallPromptForTests()).not.toBeNull();
    expect(promptFn).not.toHaveBeenCalled();

    const accepted = await triggerInstallPrompt();
    expect(accepted).toBe(true);
    expect(promptFn).toHaveBeenCalledTimes(1);
    expect(getDeferredInstallPromptForTests()).toBeNull();

    // When dismissed, beforeinstallprompt must NOT be prevented
    globalThis.localStorage.setItem(INSTALL_DISMISS_KEY, '1');
    const preventDefault2 = vi.fn();
    const evt2 = Object.assign(new Event('beforeinstallprompt'), {
      preventDefault: preventDefault2,
      prompt: vi.fn(async () => {}),
      userChoice: Promise.resolve({ outcome: 'dismissed' as const }),
    });
    expect(processBeforeInstallPromptEvent(evt2)).toBe(false);
    expect(preventDefault2).not.toHaveBeenCalled();
  });

  it('defaults first-time visitors to light mode regardless of OS dark preference and honors saved toggle state', () => {
    const storage = createMemoryStorage();
    vi.stubGlobal('window', {
      localStorage: storage,
      matchMedia: (query: string) => ({
        matches: query.includes('prefers-color-scheme: dark'),
      }),
    });

    // No saved preference -> defaults to 'light' even when OS prefers dark
    expect(resolveInitialTheme()).toBe('light');

    // Inline anti-flash script in index.html must not auto-apply dark via prefers-color-scheme
    const indexHtml = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'index.html'),
      'utf8',
    );
    expect(indexHtml).not.toContain('prefers-color-scheme: dark');
    expect(indexHtml).toContain("if (saved === 'dark')");

    // Saved choice overrides default and ThemeToggleButton renders cleanly
    storage.setItem('mahbere-theme', 'dark');
    expect(resolveInitialTheme()).toBe('dark');
    const toggleDarkHtml = renderToStaticMarkup(
      createElement(
        LanguageProvider,
        null,
        createElement(
          ThemeProvider,
          null,
          createElement(ThemeToggleButton, { showLabel: true }),
        ),
      ),
    );
    expect(toggleDarkHtml).toContain('aria-label=');

    storage.setItem('mahbere-theme', 'light');
    expect(resolveInitialTheme()).toBe('light');
  });
});

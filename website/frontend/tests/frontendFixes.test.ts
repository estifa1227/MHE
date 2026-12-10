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
import { PublicLayout } from '../src/components/PublicLayout.js';
import { scrollToRoutePosition } from '../src/components/ScrollToTop.js';
import {
  buildGoogleMapsDirectionsUrl,
  toSafeHttpUrl,
  toSafeMailtoHref,
  toSafeTelHref,
} from '../src/components/ContactSocialSection.js';
import { ContactPage } from '../src/pages/public/ContactPage.js';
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
  usePWAInstall,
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

  it('renders native Play Store-style mobile top bar, bottom tab bar, More sheet, and one-tap PWA install CTA in PublicLayout & HomePage', () => {
    expect(typeof usePWAInstall).toBe('function');

    const evt = Object.assign(new Event('beforeinstallprompt'), {
      preventDefault: vi.fn(),
      prompt: vi.fn(async () => {}),
      userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    });
    expect(processBeforeInstallPromptEvent(evt)).toBe(true);

    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ['/'] },
        createElement(
          LanguageProvider,
          null,
          createElement(
            ThemeProvider,
            null,
            createElement(
              SiteIdentityProvider,
              null,
              createElement(
                PublicLayout,
                null,
                createElement(HomePage),
              ),
            ),
          ),
        ),
      ),
    );

    // Wrapper spacing & responsive desktop/mobile bars
    expect(html).toContain('pb-20 md:pb-0');
    expect(html).toContain('md:hidden mx-auto flex h-14');
    expect(html).toContain('hidden md:flex mx-auto max-w-7xl');
    expect(html).toContain('ማኅበረ እስጢፋኖስ');
    expect(html).toContain('አማ');
    expect(html).toContain('EN');

    // Bottom 5-tab bar (Material 3 pill, equal 5-column grid) + More sheet links + Install App action
    expect(html).toContain('fixed bottom-0 inset-x-0 z-40 h-[64px]');
    expect(html).toContain('grid h-full max-w-lg grid-cols-5 items-center');
    expect(html).toContain('w-14 h-7 rounded-full');
    expect(html).toContain('bg-[#6B1D24]/[0.12] text-[#6B1D24] dark:bg-[#D4A017]/20 dark:text-[#F3C64F]');
    expect(html).not.toContain('ring-1 ring-sacredGold-500/45');
    expect(html).toContain('ቀዳሚ');
    expect(html).toContain('ተግባራት');
    expect(html).toContain('ዜና');
    expect(html).toContain('ፖርታል');
    expect(html).toContain('ተጨማሪ');
    expect(html).toContain('ዘመን አቆጣጠር');
    expect(html).toContain('/portal/login');
    expect(html).toContain('/daily-calendar');
    expect(html).toContain('/about');
    expect(html).toContain('/mission');
    expect(html).toContain('/deacons');
    expect(html).toContain('/activities');
    expect(html).toContain('/gallery');
    expect(html).toContain('/contact');
    expect(html).toContain('መተግበሪያውን ጫን');

    // Hero responsive mobile spacing, typography & eager image priority (without global preload warning)
    expect(html).toContain('pt-8 pb-10 sm:px-6 md:py-20');
    expect(html).toContain('text-2xl sm:text-4xl lg:text-5xl');
    expect(html).toContain('loading="eager"');
    expect(html).toContain('inert=""');
    expect(html).toContain('role="dialog"');

    const layoutSource = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'src', 'components', 'PublicLayout.tsx'),
      'utf8',
    );
    expect(layoutSource).not.toContain('aria-hidden={!moreOpen}');
    expect(layoutSource).toContain('?.blur()');

    const indexHtml = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'index.html'),
      'utf8',
    );
    expect(indexHtml).not.toContain('hero-church.jpg');

    // Overscroll feel in global CSS & snap classes in HomePage
    const indexCss = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'src', 'index.css'),
      'utf8',
    );
    expect(indexCss).toContain('overscroll-behavior-y: contain');

    const homeSource = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'src', 'pages', 'public', 'HomePage.tsx'),
      'utf8',
    );
    expect(homeSource).toContain('flex overflow-x-auto snap-x snap-mandatory gap-4');
  });

  it('resets window, document, and inner scroll containers on route change or scrolls smoothly to hash anchors', () => {
    const scrollToMock = vi.fn();
    const scrollIntoViewMock = vi.fn();
    const mainContainer = { scrollTop: 320 };
    const customContainer = { scrollTop: 180 };
    const docEl = { scrollTop: 450 };
    const bodyEl = { scrollTop: 450 };

    vi.stubGlobal('window', {
      scrollTo: scrollToMock,
      localStorage: createMemoryStorage(),
      matchMedia: () => ({ matches: false }),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal('document', {
      documentElement: docEl,
      body: bodyEl,
      getElementById: vi.fn((id: string) =>
        id === 'contact' ? { scrollIntoView: scrollIntoViewMock } : null,
      ),
      querySelectorAll: vi.fn(() => [mainContainer, customContainer]),
    });

    // Standard route change -> resets all scroll positions immediately
    scrollToRoutePosition('');
    expect(scrollToMock).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: 'instant',
    });
    expect(docEl.scrollTop).toBe(0);
    expect(bodyEl.scrollTop).toBe(0);
    expect(mainContainer.scrollTop).toBe(0);
    expect(customContainer.scrollTop).toBe(0);

    // Hash anchor -> smoothly scrolls to matching element
    scrollToRoutePosition('#contact');
    expect(scrollIntoViewMock).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'start',
    });

    const appSource = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'src', 'App.tsx'),
      'utf8',
    );
    expect(appSource).toContain('<BrowserRouter>');
    expect(appSource).toContain('<ScrollToTop />');
  });

  it('standardizes all UI icons to lucide-react with zero raw inline SVGs or Unicode star/arrow glyphs', () => {
    const srcDir = path.join(FRONTEND_ROOT, 'src');
    const collectTsFiles = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) return collectTsFiles(full);
        return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
      });

    const files = collectTsFiles(srcDir);
    expect(files.length).toBeGreaterThan(10);

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toContain('<svg');
    }

    const badgeSource = fs.readFileSync(
      path.join(srcDir, 'components', 'LiveEthiopianDateBadge.tsx'),
      'utf8',
    );
    expect(badgeSource).not.toContain('★');
    expect(badgeSource).not.toContain('→');
    expect(badgeSource).toContain('Star');
    expect(badgeSource).toContain('ArrowRight');

    const homeSource = fs.readFileSync(
      path.join(srcDir, 'pages', 'public', 'HomePage.tsx'),
      'utf8',
    );
    expect(homeSource).not.toContain('★');
    expect(homeSource).not.toContain('→');
  });

  it('sanitizes social/contact URLs cleanly and renders Contact & Social Media cards and footer icons without broken # links', () => {
    expect(toSafeHttpUrl('#')).toBeNull();
    expect(toSafeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(toSafeHttpUrl('https://t.me/mahbere_estifanos')).toBe(
      'https://t.me/mahbere_estifanos',
    );
    expect(toSafeTelHref('+251 911-000-000')).toBe('tel:+251911000000');
    expect(toSafeTelHref('invalid')).toBeNull();
    expect(toSafeMailtoHref('info@mahbere.org')).toBe('mailto:info@mahbere.org');
    expect(toSafeMailtoHref('not-an-email')).toBeNull();
    expect(buildGoogleMapsDirectionsUrl('Arba Minch, Ethiopia')).toContain(
      'https://www.google.com/maps/search/?api=1&query=',
    );

    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ['/contact'] },
        createElement(
          LanguageProvider,
          null,
          createElement(
            ThemeProvider,
            null,
            createElement(
              SiteIdentityProvider,
              null,
              createElement(
                PublicLayout,
                null,
                createElement(ContactPage),
              ),
            ),
          ),
        ),
      ),
    );

    expect(html).not.toContain('href="#"');
    expect(html).toContain('grid-cols-1 sm:grid-cols-2 lg:grid-cols-4');
    expect(html).toContain('w-10 h-10 rounded-full');
    expect(html).toContain('https://www.google.com/maps/search/?api=1&amp;query=');
    expect(html).toContain('ቴሌግራም');
    expect(html).toContain('ስልክ');
    expect(html).toContain('ፌስቡክ እና ዩቲዩብ');
    expect(html).toContain('አድራሻ');
  });
});

import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { MAHBERE_BRANDING } from '@mahbere/shared';
import { Download, Globe, LogIn, Menu, Share, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useSiteIdentity } from '../context/SiteIdentityContext';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { ThemeToggleButton } from './ThemeToggleButton';

const PUBLIC_NAV_LINKS = [
  { to: '/', labelEn: 'Home', labelAm: 'ቀዳሚ ገጽ' },
  { to: '/about', labelEn: 'About', labelAm: 'ስለ ማኅበሩ' },
  { to: '/mission', labelEn: 'Mission', labelAm: 'ዓላማና ተልዕኮ' },
  { to: '/deacons', labelEn: 'Our Deacons', labelAm: 'ዲያቆናቶቻችን' },
  { to: '/activities', labelEn: 'Activities', labelAm: 'ተግባራት' },
  { to: '/news', labelEn: 'News', labelAm: 'ዜናና ማስታወቂያ' },
  { to: '/gallery', labelEn: 'Gallery', labelAm: 'ፎቶዎች' },
  { to: '/contact', labelEn: 'Contact', labelAm: 'ያግኙን' },
] as const;

export function PublicLayout({ children }: { children: ReactNode }) {
  const { lang, toggleLang, t } = useLanguage();
  const { siteIdentity } = useSiteIdentity();
  const {
    canPromptInstall,
    isIosSafari,
    isAndroidFirefox,
    dismissFirefoxTip,
    promptInstall,
  } = usePwaInstall();
  const [mobileOpen, setMobileOpen] = useState(false);

  const siteName = t(siteIdentity.siteNameEn, siteIdentity.siteNameAm);
  const shortSiteName = t(
    MAHBERE_BRANDING.shortNameEn,
    MAHBERE_BRANDING.shortNameAm,
  );
  const subtitle = t(siteIdentity.subtitleEn, siteIdentity.subtitleAm);
  const footerTagline = t(
    siteIdentity.footerTaglineEn,
    siteIdentity.footerTaglineAm,
  );
  const contactLocation = t(
    siteIdentity.contactLocationEn,
    siteIdentity.contactLocationAm,
  );

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <div className="min-h-screen flex flex-col bg-parchment-100 text-ink-900 overflow-x-clip">
      <div className="h-1.5 w-full tilet-border" />

      <header className="sticky top-0 z-40 border-b border-parchment-300 bg-parchment-50/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="flex min-h-16 sm:min-h-20 py-2 items-center justify-between gap-2 sm:gap-4">
            <Link
              to="/"
              className="flex items-center gap-2.5 sm:gap-3 group min-w-0 flex-1 lg:flex-initial lg:max-w-[260px] xl:max-w-[310px]"
            >
              <img
                src="/icons/mahbere-logo.png"
                alt={siteName || shortSiteName}
                className="h-10 w-10 sm:h-11 sm:w-11 shrink-0 rounded-full object-cover border border-[#B8860B] bg-white shadow-sm transition-transform group-hover:scale-105"
              />
              <div className="min-w-0">
                {siteName && (
                  <p className="font-serif text-sm sm:text-base font-bold tracking-tight text-burgundy-900 leading-tight">
                    {siteName}
                  </p>
                )}
                {subtitle && (
                  <p className="text-[11px] sm:text-xs text-ink-700 font-medium leading-snug">
                    {subtitle}
                  </p>
                )}
              </div>
            </Link>

            <nav
              className="hidden lg:flex items-center gap-0.5 xl:gap-1 shrink-0"
              aria-label={t('Public navigation', 'ዋና ምናሌ')}
            >
              {PUBLIC_NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `px-2.5 xl:px-3 py-2 rounded-lg text-xs xl:text-sm font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-burgundy-800 text-parchment-50'
                        : 'text-ink-800 hover:bg-parchment-200 hover:text-burgundy-900'
                    }`
                  }
                >
                  {lang === 'am' ? item.labelAm : item.labelEn}
                </NavLink>
              ))}
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <ThemeToggleButton className="h-9 w-9 sm:min-h-[40px] sm:min-w-[40px] rounded-lg border-sacredGold-500/50 bg-parchment-100 p-1.5" />

              <button
                type="button"
                onClick={toggleLang}
                className="hidden lg:inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-sacredGold-500/50 bg-parchment-100 px-3 py-1.5 text-xs font-semibold text-burgundy-900 hover:bg-parchment-200 transition-colors"
                aria-label={t('Toggle language', 'ቋንቋ ቀይር')}
              >
                <Globe className="h-3.5 w-3.5 text-sacredGold-600" />
                <span>{lang === 'en' ? 'አማርኛ' : 'English'}</span>
              </button>

              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                className="lg:hidden inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-2 text-ink-800 hover:bg-parchment-200 transition-colors"
                aria-label={t('Toggle navigation menu', 'ምናሌውን ክፈት/ዝጋ')}
                aria-expanded={mobileOpen}
              >
                {mobileOpen ? (
                  <X className="h-6 w-6" />
                ) : (
                  <Menu className="h-6 w-6" />
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer (< lg) */}
      <div
        className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-200 ${
          mobileOpen
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileOpen}
      >
        <div
          className="absolute inset-0 bg-black/50"
          onClick={() => setMobileOpen(false)}
        />
        <aside
          className={`absolute right-0 top-0 bottom-0 w-72 max-w-[85vw] bg-parchment-50 border-l border-parchment-300 shadow-2xl flex flex-col transition-transform duration-200 ${
            mobileOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between px-4 py-4 border-b border-parchment-300">
            <span className="font-serif text-lg font-bold text-burgundy-900">
              {t('Menu', 'ማውጫ')}
            </span>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-ink-800 hover:bg-parchment-200"
              aria-label={t('Close navigation menu', 'ምናሌውን ዝጋ')}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
            {PUBLIC_NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-[44px] items-center px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-burgundy-800 text-parchment-50'
                      : 'text-ink-800 hover:bg-parchment-200'
                  }`
                }
              >
                {lang === 'am' ? item.labelAm : item.labelEn}
              </NavLink>
            ))}

            <NavLink
              to="/daily-calendar"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex min-h-[44px] items-center px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-burgundy-800 text-parchment-50'
                    : 'text-ink-800 hover:bg-parchment-200'
                }`
              }
            >
              {t('Daily Synaxarium', 'የዕለቱ ስንክሳር')}
            </NavLink>
          </nav>

          <div className="border-t border-parchment-300 p-4 space-y-2.5">
              {canPromptInstall && (
                <button
                  type="button"
                  onClick={() => {
                    void promptInstall();
                    setMobileOpen(false);
                  }}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-burgundy-200 bg-parchment-100 px-4 py-2 text-xs font-semibold text-burgundy-800 hover:bg-parchment-200 transition-colors"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>{t('Install App', 'መተግበሪያውን ይጫኑ')}</span>
                </button>
              )}
              {!canPromptInstall && isIosSafari && (
                <div className="flex items-start gap-2 rounded-xl border border-sacredGold-300/60 bg-parchment-100 px-3 py-2 text-[11px] leading-snug text-burgundy-800">
                  <Share className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sacredGold-600" />
                  <span>
                    {t(
                      'Install App: tap Share → "Add to Home Screen"',
                      'መተግበሪያውን ለመጫን «አጋራ» → «ወደ መነሻ ገጽ አክል» የሚለውን ይጫኑ',
                    )}
                  </span>
                </div>
              )}
              {!canPromptInstall && isAndroidFirefox && (
                <div className="flex items-start justify-between gap-2 rounded-xl border border-sacredGold-300/60 bg-parchment-100 px-3 py-2 text-[11px] leading-snug text-burgundy-800">
                  <span>
                    {t(
                      "For a full standalone app without a browser badge, open this link in Google Chrome and tap 'Install App'.",
                      'ያለ ብራውዘር ምልክት ሙሉ መተግበሪያ ለመጫን ይህን ሊንክ በጎግል ክሮም ከፍተው «መተግበሪያውን ይጫኑ» የሚለውን ይጫኑ።',
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={dismissFirefoxTip}
                    aria-label={t('Dismiss', 'ዝጋ')}
                    className="shrink-0 rounded p-0.5 text-burgundy-700 hover:bg-parchment-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            <div className="flex items-center gap-2">
              <ThemeToggleButton
                showLabel
                className="flex-1 min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold"
              />
              <button
                type="button"
                onClick={toggleLang}
                className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-sacredGold-500/50 bg-parchment-100 px-3 py-2 text-xs font-semibold text-burgundy-900 hover:bg-parchment-200 dark:border-[#2E2925] dark:bg-[#25211E] dark:text-[#F5F0E8] transition-colors"
                aria-label={t('Toggle language', 'ቋንቋ ቀይር')}
              >
                <Globe className="h-4 w-4 text-sacredGold-600" />
                <span>{lang === 'en' ? 'አማርኛ' : 'English'}</span>
              </button>
            </div>
            <Link
              to="/portal/login"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-burgundy-800 px-4 py-2.5 text-sm font-semibold text-parchment-50 hover:bg-burgundy-900 transition-colors"
            >
              <LogIn className="h-4 w-4" />
              <span>{t('Member Portal / Login', 'የአባላት መግቢያ')}</span>
            </Link>
          </div>
        </aside>
      </div>

      <main className="flex-1 min-w-0">{children}</main>

      <footer className="mt-16 border-t border-parchment-300 bg-burgundy-950 text-parchment-100">
        <div className="h-1 w-full tilet-border" />
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-3">
            <div>
              <div className="flex items-center gap-3 text-sacredGold-400">
                <img
                  src="/icons/mahbere-logo.png"
                  alt={siteName || shortSiteName}
                  className="h-11 w-11 shrink-0 rounded-full object-cover border border-[#B8860B] bg-white shadow-sm"
                />
                {siteName && (
                  <span className="font-serif text-lg sm:text-xl font-bold text-parchment-50 leading-snug">
                    {siteName}
                  </span>
                )}
              </div>
              {footerTagline && (
                <p className="mt-3 text-sm text-parchment-200/80 leading-relaxed">
                  {footerTagline}
                </p>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-sacredGold-400">
                {t('Explore', 'ገጾች')}
              </h3>
              <ul className="mt-3 grid grid-cols-2 gap-2 text-sm text-parchment-200/85">
                {PUBLIC_NAV_LINKS.map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="inline-block py-1 hover:text-sacredGold-400 transition-colors"
                    >
                      {lang === 'am' ? item.labelAm : item.labelEn}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    to="/daily-calendar"
                    className="inline-block py-1 hover:text-sacredGold-400 transition-colors"
                  >
                    {t('Daily Synaxarium', 'የዕለቱ ስንክሳር')}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-sacredGold-400">
                {t('Contact & Fellowship', 'ግንኙነት')}
              </h3>
              <p className="mt-3 text-sm text-parchment-200/85">
                {t(
                  'Ethiopian Orthodox Tewahedo Church Fellowship',
                  'የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ቤተ ክርስቲያን ማኅበር',
                )}
              </p>
              {contactLocation && (
                <p className="mt-1 text-sm text-parchment-200/75">
                  {contactLocation}
                </p>
              )}
              {siteIdentity.contactEmail && (
                <p className="mt-1 text-xs text-parchment-200/75 break-all">
                  {siteIdentity.contactEmail}
                </p>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Link
                  to="/contact"
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-sacredGold-500/40 px-3 py-1.5 text-xs font-medium text-sacredGold-400 hover:bg-burgundy-900 transition-colors"
                >
                  {t('Reach Out to the Mahbere', 'ማኅበሩን ያግኙ')}
                </Link>
                {canPromptInstall && (
                  <button
                    type="button"
                    onClick={() => void promptInstall()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-parchment-200/25 bg-burgundy-900/70 px-3 py-1.5 text-xs font-medium text-parchment-100 hover:bg-burgundy-800 transition-colors"
                  >
                    <Download className="h-3.5 w-3.5 text-sacredGold-400" />
                    <span>{t('Install App', 'መተግበሪያውን ይጫኑ')}</span>
                  </button>
                )}
              </div>
              {!canPromptInstall && isIosSafari && (
                <p className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] text-parchment-200/80">
                  <Share className="h-3.5 w-3.5 shrink-0 text-sacredGold-400" />
                  <span>
                    {t(
                      'iOS Safari: tap Share → Add to Home Screen to install',
                      'መተግበሪያውን ለመጫን «አጋራ» → «ወደ መነሻ ገጽ አክል» የሚለውን ይጫኑ',
                    )}
                  </span>
                </p>
              )}
              {!canPromptInstall && isAndroidFirefox && (
                <div className="mt-2.5 flex items-start justify-between gap-2 rounded-lg border border-parchment-200/20 bg-burgundy-900/70 px-3 py-2 text-[11px] text-parchment-200/90">
                  <span>
                    {t(
                      "For a full standalone app without a browser badge, open this link in Google Chrome and tap 'Install App'.",
                      'ያለ ብራውዘር ምልክት ሙሉ መተግበሪያ ለመጫን ይህን ሊንክ በጎግል ክሮም ከፍተው «መተግበሪያውን ይጫኑ» የሚለውን ይጫኑ።',
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={dismissFirefoxTip}
                    aria-label={t('Dismiss', 'ዝጋ')}
                    className="shrink-0 rounded p-0.5 text-parchment-200 hover:bg-white/10"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="mt-10 border-t border-burgundy-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-parchment-300/70">
            <p>
              © {new Date().getFullYear()} {siteName || 'Mahbere'}
            </p>
            <p className="text-center sm:text-right">
              {t(
                'Public recognition • Spiritual fellowship • Faithful service',
                'ይፋዊ እውቅና • መንፈሳዊ አንድነት • ታማኝ አገልግሎት',
              )}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { MAHBERE_BRANDING } from '@mahbere/shared';
import {
  CalendarDays,
  Church,
  Compass,
  Download,
  Globe,
  Home,
  Images,
  LayoutDashboard,
  LogIn,
  Mail,
  MapPin,
  MoreHorizontal,
  Newspaper,
  Phone,
  Send,
  Share,
  Sparkles,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useOptionalAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useSiteIdentity } from '../context/SiteIdentityContext';
import { usePWAInstall } from '../hooks/usePwaInstall';
import {
  buildGoogleMapsDirectionsUrl,
  toSafeHttpUrl,
  toSafeMailtoHref,
  toSafeTelHref,
} from './ContactSocialSection';
import { LiveEthiopianDateBadge } from './LiveEthiopianDateBadge';
import { scrollToRoutePosition } from './ScrollToTop';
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

const MORE_SHEET_LINKS = [
  {
    to: '/daily-calendar',
    labelEn: 'Ethiopian Calendar',
    labelAm: 'ዘመን አቆጣጠር',
    icon: CalendarDays,
  },
  {
    to: '/about',
    labelEn: 'About Us',
    labelAm: 'ስለ ማኅበሩ',
    icon: Church,
  },
  {
    to: '/mission',
    labelEn: 'Mission & Vision',
    labelAm: 'ዓላማና ተልዕኮ',
    icon: Compass,
  },
  {
    to: '/deacons',
    labelEn: 'Our Deacons',
    labelAm: 'ዲያቆናቶቻችን',
    icon: Users,
  },
  {
    to: '/gallery',
    labelEn: 'Photo Gallery',
    labelAm: 'ፎቶዎች',
    icon: Images,
  },
  {
    to: '/contact',
    labelEn: 'Contact Us',
    labelAm: 'ያግኙን',
    icon: Mail,
  },
] as const;

export function PublicLayout({ children }: { children: ReactNode }) {
  const auth = useOptionalAuth();
  const { lang, toggleLang, t } = useLanguage();
  const { siteIdentity } = useSiteIdentity();
  const { pathname } = useLocation();
  const {
    canPromptInstall,
    isIosSafari,
    isAndroidFirefox,
    isStandalone,
    dismissFirefoxTip,
    promptInstall,
  } = usePWAInstall();
  const [moreOpen, setMoreOpen] = useState(false);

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

  const isMoreRouteActive = MORE_SHEET_LINKS.some(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
  );

  const closeMoreDrawer = () => {
    if (typeof document !== 'undefined') {
      (document.activeElement as HTMLElement | null)?.blur();
    }
    setMoreOpen(false);
  };

  const handleNavigationClick = (closeMore = false) => {
    if (closeMore) {
      closeMoreDrawer();
    }
    if (typeof document !== 'undefined' && document.body?.style) {
      document.body.style.overflow = '';
    }
    scrollToRoutePosition('');
  };

  useEffect(() => {
    closeMoreDrawer();
    if (typeof document !== 'undefined' && document.body?.style) {
      document.body.style.overflow = '';
    }
  }, [pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMoreDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreOpen]);

  const bottomTabClass = ({ isActive }: { isActive: boolean }) =>
    `group flex w-full h-full min-w-0 flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform ${
      isActive
        ? 'text-[#6B1D24] dark:text-[#F3C64F] font-semibold'
        : 'text-[#5C5349] dark:text-[#9C9288] hover:text-[#6B1D24] dark:hover:text-[#F5F0E8] font-medium'
    }`;

  const renderBottomTabContent = (
    Icon: typeof Home,
    label: string,
    isActive: boolean,
  ) => (
    <>
      <span
        className={`w-14 h-7 rounded-full flex items-center justify-center transition-all duration-200 ${
          isActive
            ? 'bg-[#6B1D24]/[0.12] text-[#6B1D24] dark:bg-[#D4A017]/20 dark:text-[#F3C64F]'
            : 'bg-transparent'
        }`}
      >
        <Icon
          className="w-[18px] h-[18px] shrink-0"
          strokeWidth={isActive ? 2.25 : 1.75}
        />
      </span>
      <span
        className={`text-[11px] leading-none tracking-tight truncate max-w-full px-0.5 ${
          isActive ? 'font-semibold' : 'font-medium'
        }`}
      >
        {label}
      </span>
    </>
  );

  const portalTo = auth?.user
    ? auth.user.role === 'ADMIN'
      ? '/admin'
      : '/dashboard'
    : '/portal/login';
  const portalIcon = auth?.user ? LayoutDashboard : LogIn;

  const bottomRouteTabs = [
    { to: '/', end: true, icon: Home, label: t('Home', 'ቀዳሚ') },
    {
      to: '/activities',
      end: false,
      icon: Sparkles,
      label: t('Activities', 'ተግባራት'),
    },
    { to: '/news', end: false, icon: Newspaper, label: t('News', 'ዜና') },
    {
      to: portalTo,
      end: false,
      icon: portalIcon,
      label: t('Portal', 'ፖርታል'),
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-parchment-100 text-ink-900 overflow-x-clip pb-20 md:pb-0">
      <div className="h-1.5 w-full tilet-border" />

      <header className="sticky top-0 z-40 border-b border-[#E6DFD3] dark:border-[#2E2925] bg-[#FAF7F2]/95 dark:bg-[#1C1917]/95 backdrop-blur">
        {/* Compact Native Mobile App Top Bar (< 768px) */}
        <div className="md:hidden mx-auto flex h-14 items-center justify-between gap-2 px-3">
          <Link
            to="/"
            className="flex items-center gap-2 min-w-0 active:scale-95 transition-transform"
          >
            <img
              src="/icons/mahbere-logo.png"
              alt={shortSiteName}
              className="w-8 h-8 shrink-0 rounded-full object-cover border border-[#B8860B] bg-white shadow-xs"
            />
            <span className="font-serif font-bold text-sm truncate text-burgundy-900 dark:text-[#F5F0E8]">
              {shortSiteName}
            </span>
          </Link>

          <div className="flex items-center gap-1.5 shrink-0">
            <LiveEthiopianDateBadge variant="compact" />
            <ThemeToggleButton className="h-8 w-8 rounded-full border-[#E6DFD3] dark:border-[#2E2925] bg-parchment-100 dark:bg-[#25211E] p-1.5 active:scale-95 transition-transform" />
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-sacredGold-500/50 bg-parchment-100 dark:bg-[#25211E] dark:border-[#2E2925] px-2.5 text-[11px] font-semibold text-burgundy-900 dark:text-[#F5F0E8] active:scale-95 transition-transform"
              aria-label={t('Toggle language', 'ቋንቋ ቀይር')}
            >
              <span
                className={
                  lang === 'am'
                    ? 'font-bold text-burgundy-800 dark:text-sacredGold-300'
                    : 'opacity-65'
                }
              >
                አማ
              </span>
              <span className="opacity-40">/</span>
              <span
                className={
                  lang === 'en'
                    ? 'font-bold text-burgundy-800 dark:text-sacredGold-300'
                    : 'opacity-65'
                }
              >
                EN
              </span>
            </button>
          </div>
        </div>

        {/* Full Desktop Navigation Bar (>= 768px) */}
        <div className="hidden md:flex mx-auto max-w-7xl px-4 lg:px-8 min-h-20 py-2 items-center justify-between gap-2 lg:gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 lg:gap-3 group min-w-0 md:max-w-[185px] lg:max-w-[245px] xl:max-w-[310px]"
          >
            <img
              src="/icons/mahbere-logo.png"
              alt={siteName || shortSiteName}
              className="h-10 w-10 lg:h-11 lg:w-11 shrink-0 rounded-full object-cover border border-[#B8860B] bg-white shadow-sm transition-transform group-hover:scale-105"
            />
            <div className="min-w-0">
              {siteName && (
                <p className="font-serif text-xs lg:text-sm xl:text-base font-bold tracking-tight text-burgundy-900 leading-tight line-clamp-2">
                  {siteName}
                </p>
              )}
              {subtitle && (
                <p className="hidden lg:block text-[11px] xl:text-xs text-ink-700 font-medium leading-snug truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </Link>

          <nav
            className="flex items-center gap-0.5 xl:gap-1 min-w-0 overflow-x-auto no-scrollbar"
            aria-label={t('Public navigation', 'ዋና ምናሌ')}
          >
            {PUBLIC_NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `px-1.5 lg:px-2.5 xl:px-3 py-1.5 lg:py-2 rounded-lg text-[11px] lg:text-xs xl:text-sm font-medium whitespace-nowrap transition-colors ${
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

          <div className="flex items-center gap-1.5 lg:gap-2 shrink-0">
            <LiveEthiopianDateBadge variant="header" />
            <ThemeToggleButton className="h-9 w-9 lg:min-h-[40px] lg:min-w-[40px] rounded-lg border-sacredGold-500/50 bg-parchment-100 p-1.5" />

            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex min-h-[36px] lg:min-h-[40px] items-center gap-1.5 rounded-lg border border-sacredGold-500/50 bg-parchment-100 px-2.5 lg:px-3 py-1.5 text-xs font-semibold text-burgundy-900 hover:bg-parchment-200 transition-colors"
              aria-label={t('Toggle language', 'ቋንቋ ቀይር')}
            >
              <Globe className="w-4 h-4 text-sacredGold-600 shrink-0" />
              <span>{lang === 'en' ? 'አማርኛ' : 'English'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile "More" Bottom Sheet (< 768px) */}
      <div
        className={`md:hidden fixed inset-0 z-50 transition-opacity duration-200 ${
          moreOpen
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
        {...(!moreOpen ? ({ inert: '' } as Record<string, string>) : {})}
      >
        <div
          className="absolute inset-0 bg-black/50 backdrop-blur-[1px]"
          onClick={closeMoreDrawer}
        />
        <section
          role="dialog"
          aria-modal={moreOpen}
          aria-label={t('More pages and app options', 'ተጨማሪ ገጾች እና አማራጮች')}
          className={`absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl border-t border-[#E6DFD3] dark:border-[#2E2925] bg-[#FAF7F2] dark:bg-[#1C1917] shadow-2xl pb-[calc(1rem+env(safe-area-inset-bottom))] transition-transform duration-200 ${
            moreOpen ? 'translate-y-0' : 'translate-y-full'
          }`}
        >
          <div className="mx-auto mt-2.5 mb-1 h-1.5 w-10 rounded-full bg-ink-700/25 dark:bg-white/20" />
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#E6DFD3] dark:border-[#2E2925]">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src="/icons/mahbere-logo.png"
                alt={shortSiteName}
                className="h-7 w-7 rounded-full object-cover border border-[#B8860B] bg-white"
              />
              <span className="font-serif text-base font-bold text-burgundy-900 dark:text-[#F5F0E8] truncate">
                {t('More', 'ተጨማሪ')}
              </span>
            </div>
            <button
              type="button"
              onClick={closeMoreDrawer}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-800 dark:text-[#F5F0E8] hover:bg-parchment-200 active:scale-95 transition-transform"
              aria-label={t('Close menu', 'ምናሌውን ዝጋ')}
            >
              <X className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </button>
          </div>

          <nav
            className="grid grid-cols-2 gap-2.5 px-4 py-4"
            aria-label={t('Secondary pages', 'ተጨማሪ ገጾች')}
          >
            {MORE_SHEET_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => handleNavigationClick(true)}
                  className={({ isActive }) =>
                    `flex min-h-[52px] items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-sm font-semibold active:scale-95 transition-all ${
                      isActive
                        ? 'border-sacredGold-500/60 bg-burgundy-800 text-parchment-50 shadow-xs'
                        : 'border-[#E6DFD3] dark:border-[#2E2925] bg-parchment-100/90 dark:bg-[#25211E] text-ink-800 dark:text-[#F5F0E8] hover:border-sacredGold-500/50'
                    }`
                  }
                >
                  <Icon className="w-[18px] h-[18px] shrink-0 text-sacredGold-500" strokeWidth={1.75} />
                  <span className="truncate">
                    {lang === 'am' ? item.labelAm : item.labelEn}
                  </span>
                </NavLink>
              );
            })}
          </nav>

          <div className="border-t border-[#E6DFD3] dark:border-[#2E2925] px-4 pt-3 pb-2 space-y-2.5">
            {canPromptInstall && !isStandalone && (
              <button
                type="button"
                onClick={() => {
                  void promptInstall();
                  closeMoreDrawer();
                }}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-sacredGold-500 px-4 py-2.5 text-sm font-bold text-burgundy-950 shadow-sm hover:bg-sacredGold-400 active:scale-95 transition-all"
              >
                <Download className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} />
                <span>{t('Install App', 'መተግበሪያውን ጫን')}</span>
              </button>
            )}
            {!canPromptInstall && isIosSafari && (
              <div className="flex items-start gap-2 rounded-2xl border border-sacredGold-300/60 bg-parchment-100 dark:bg-[#25211E] px-3.5 py-2.5 text-xs leading-snug text-burgundy-800 dark:text-[#F5F0E8]">
                <Share className="mt-0.5 h-4 w-4 shrink-0 text-sacredGold-600" />
                <span>
                  {t(
                    'Install App: tap Share → "Add to Home Screen"',
                    'መተግበሪያውን ለመጫን «አጋራ» → «ወደ መነሻ ገጽ አክል» የሚለውን ይጫኑ',
                  )}
                </span>
              </div>
            )}
            {!canPromptInstall && isAndroidFirefox && (
              <div className="flex items-start justify-between gap-2 rounded-2xl border border-sacredGold-300/60 bg-parchment-100 dark:bg-[#25211E] px-3.5 py-2.5 text-xs leading-snug text-burgundy-800 dark:text-[#F5F0E8]">
                <span>
                  {t(
                    "For a full standalone app without a browser badge, open this link in Google Chrome and tap 'Install App'.",
                    'ያለ ብራውዘር ምልክት ሙሉ መተግበሪያ ለመጫን ይህን ሊንክ በጎግል ክሮም ከፍተው «መተግበሪያውን ጫን» የሚለውን ይጫኑ።',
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
          </div>
        </section>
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
                      onClick={() => handleNavigationClick()}
                      className="inline-block py-1 hover:text-sacredGold-400 transition-colors"
                    >
                      {lang === 'am' ? item.labelAm : item.labelEn}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    to="/daily-calendar"
                    onClick={() => handleNavigationClick()}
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

              {/* Footer Circular Social & Contact Row */}
              {(() => {
                const footerTelegram = toSafeHttpUrl(siteIdentity.telegramUrl);
                const footerFacebook = toSafeHttpUrl(siteIdentity.facebookUrl);
                const footerYoutube = toSafeHttpUrl(siteIdentity.youtubeUrl);
                const footerPhone = toSafeTelHref(siteIdentity.contactPhone);
                const footerEmail = toSafeMailtoHref(siteIdentity.contactEmail);
                const footerMaps = buildGoogleMapsDirectionsUrl(
                  siteIdentity.contactLocationEn?.trim() ||
                    'Arba Minch Debre Mehret Medhanealem Cathedral, Arba Minch, Ethiopia',
                );
                const circleBtnClass =
                  'w-10 h-10 rounded-full flex items-center justify-center border border-sacredGold-500/35 bg-burgundy-900/75 text-sacredGold-300 hover:bg-burgundy-800 hover:border-sacredGold-400 active:scale-95 transition-all';

                return (
                  <div
                    className="mt-4 flex flex-wrap items-center gap-2"
                    aria-label={t('Social media and direct contact links', 'ማኅበራዊ ገጾች እና የመገኛ አድራሻዎች')}
                  >
                    {footerTelegram && (
                      <a
                        href={footerTelegram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={circleBtnClass}
                        aria-label={t('Telegram channel', 'የቴሌግራም ገጽ')}
                        title={t('Telegram', 'ቴሌግራም')}
                      >
                        <Send className="w-[18px] h-[18px]" strokeWidth={1.75} />
                      </a>
                    )}
                    {footerPhone && (
                      <a
                        href={footerPhone}
                        className={circleBtnClass}
                        aria-label={t('Call Mahbere phone', 'በስልክ ይደውሉ')}
                        title={siteIdentity.contactPhone}
                      >
                        <Phone className="w-[18px] h-[18px]" strokeWidth={1.75} />
                      </a>
                    )}
                    {footerEmail ? (
                      <a
                        href={footerEmail}
                        className={circleBtnClass}
                        aria-label={t('Send email', 'ኢሜይል ይላኩ')}
                        title={siteIdentity.contactEmail}
                      >
                        <Mail className="w-[18px] h-[18px]" strokeWidth={1.75} />
                      </a>
                    ) : (
                      <Link
                        to="/contact"
                        onClick={() => handleNavigationClick()}
                        className={circleBtnClass}
                        aria-label={t('Contact Mahbere', 'ማኅበሩን ያግኙ')}
                        title={t('Contact Us', 'ያግኙን')}
                      >
                        <Mail className="w-[18px] h-[18px]" strokeWidth={1.75} />
                      </Link>
                    )}
                    <a
                      href={footerMaps}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={circleBtnClass}
                      aria-label={t('Cathedral location on Google Maps', 'የካቴድራሉ አድራሻ በካርታ')}
                      title={t('Google Maps', 'ጉግል ካርታ')}
                    >
                      <MapPin className="w-[18px] h-[18px]" strokeWidth={1.75} />
                    </a>
                    {footerFacebook && (
                      <a
                        href={footerFacebook}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={circleBtnClass}
                        aria-label={t('Facebook page', 'የፌስቡክ ገጽ')}
                        title="Facebook"
                      >
                        <Globe className="w-[18px] h-[18px]" strokeWidth={1.75} />
                      </a>
                    )}
                    {footerYoutube && (
                      <a
                        href={footerYoutube}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={circleBtnClass}
                        aria-label={t('YouTube channel', 'የዩቲዩብ ቻናል')}
                        title="YouTube"
                      >
                        <Video className="w-[18px] h-[18px]" strokeWidth={1.75} />
                      </a>
                    )}
                  </div>
                );
              })()}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Link
                  to="/contact"
                  onClick={() => handleNavigationClick()}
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

      {/* Play Store-Style Mobile Bottom Tab Bar (< 768px) */}
      <nav
        aria-label={t('Mobile bottom navigation', 'የሞባይል ዋና ምናሌ')}
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-[64px] px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] bg-[#FAF7F2]/95 dark:bg-[#141210]/95 backdrop-blur-md border-t border-[#E6DFD3]/80 dark:border-[#2A2521] shadow-[0_-4px_20px_rgba(0,0,0,0.06)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.45)]"
      >
        <div className="mx-auto grid h-full max-w-lg grid-cols-5 items-center">
          {bottomRouteTabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              onClick={() => handleNavigationClick(true)}
              className={bottomTabClass}
            >
              {({ isActive }) =>
                renderBottomTabContent(tab.icon, tab.label, isActive)
              }
            </NavLink>
          ))}

          <button
            type="button"
            onClick={() => (moreOpen ? closeMoreDrawer() : setMoreOpen(true))}
            aria-expanded={moreOpen}
            className={bottomTabClass({
              isActive: moreOpen || isMoreRouteActive,
            })}
          >
            {renderBottomTabContent(
              MoreHorizontal,
              t('More', 'ተጨማሪ'),
              moreOpen || isMoreRouteActive,
            )}
          </button>
        </div>
      </nav>
    </div>
  );
}

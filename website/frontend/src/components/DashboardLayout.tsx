import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarCheck2,
  CheckCheck,
  ClipboardCheck,
  Download,
  FileText,
  Globe,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Send,
  Share,
  Shield,
  ScrollText,
  UserCheck,
  UserCog,
  Wallet,
  X,
} from 'lucide-react';
import {
  MAHBERE_BRANDING,
  formatDeaconName,
  formatRoleLabel,
  getCurrentEthiopianDateInAddisAbaba,
  stripDeaconTitlePrefix,
} from '@mahbere/shared';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useSiteIdentity } from '../context/SiteIdentityContext';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { ThemeToggleButton } from './ThemeToggleButton';
import { notificationsApi, type InAppNotificationDto } from '../lib/api';

export function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { lang, toggleLang, t } = useLanguage();
  const { siteIdentity } = useSiteIdentity();
  const {
    canPromptInstall,
    isIosSafari,
    isAndroidFirefox,
    dismissFirefoxTip,
    promptInstall,
  } = usePwaInstall();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<InAppNotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const loadNotifications = async () => {
    try {
      const res = await notificationsApi.list();
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch {
      // Ignore transient fetch errors
    }
  };

  useEffect(() => {
    if (user?.status === 'APPROVED') {
      void loadNotifications();
    }
  }, [user?.id, user?.status]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const handleMarkRead = async (id: string) => {
    await notificationsApi.markRead(id);
    await loadNotifications();
  };

  const handleMarkAllRead = async () => {
    await notificationsApi.markAllRead();
    await loadNotifications();
  };

  const handleLogout = async () => {
    await logout();
    navigate('/portal/login');
  };

  const currentEthYear = getCurrentEthiopianDateInAddisAbaba().year;
  const hasFinanceTerm = Boolean(
    user?.activeCommittees?.some(
      (c) =>
        c.committeeRole === 'FINANCE_CONTROLLER' &&
        c.status === 'ACTIVE' &&
        c.ethiopianYear === currentEthYear,
    ),
  );
  const hasAttendanceTerm = Boolean(
    user?.activeCommittees?.some(
      (c) =>
        c.committeeRole === 'ATTENDANCE_CONTROLLER' &&
        c.status === 'ACTIVE' &&
        c.ethiopianYear === currentEthYear,
    ),
  );
  const isOfficer =
    user?.role === 'ADMIN' ||
    user?.role === 'ATTENDANCE_OFFICER' ||
    hasAttendanceTerm;
  const isAdmin = user?.role === 'ADMIN';

  const siteTitle =
    t(siteIdentity.siteNameEn, siteIdentity.siteNameAm) ||
    t(MAHBERE_BRANDING.fullNameEn, MAHBERE_BRANDING.fullNameAm);
  const shortTitle = t(
    MAHBERE_BRANDING.shortNameEn,
    MAHBERE_BRANDING.shortNameAm,
  );

  const navItemClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-[44px] items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
      isActive
        ? 'bg-gradient-to-r from-burgundy-800 to-burgundy-900 text-parchment-50 shadow-sm'
        : 'text-ink-800 hover:bg-parchment-200/80'
    }`;

  const bottomNavItemClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-col items-center justify-center gap-0.5 flex-1 min-h-[56px] px-1 py-1.5 text-[10px] font-semibold transition-colors ${
      isActive ? 'text-burgundy-900' : 'text-ink-700 hover:text-burgundy-800'
    }`;

  const roleLabel = user?.role
    ? formatRoleLabel(
        user.role === 'DEACON' && isOfficer ? 'ATTENDANCE_OFFICER' : user.role,
        lang,
      )
    : formatRoleLabel('DEACON', lang);

  const renderSidebarLinks = (onNavigate?: () => void) => {
    const adminSection = isAdmin ? (
      <>
        <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-burgundy-800">
          {t('Administration', 'የአስተዳደር ክፍል')}
        </p>
        <NavLink to="/admin" end className={navItemClass} onClick={onNavigate}>
          <Shield className="h-4 w-4 shrink-0" />
          <span>{t('Admin Overview', 'የአስተዳዳሪ ዋና ገጽ')}</span>
        </NavLink>
        <NavLink to="/admin/deacons" className={navItemClass} onClick={onNavigate}>
          <UserCheck className="h-4 w-4 shrink-0" />
          <span>{t('Deacons & Curation', 'ዲያቆናት እና ማጽደቂያ')}</span>
        </NavLink>
        <NavLink to="/admin/committee" className={navItemClass} onClick={onNavigate}>
          <Award className="h-4 w-4 shrink-0" />
          <span>{t('Yearly Committee Roles', 'የዓመቱ ኃላፊዎች')}</span>
        </NavLink>
        <NavLink to="/admin/zikr-tera" className={navItemClass} onClick={onNavigate}>
          <CalendarCheck2 className="w-4 h-4 shrink-0" />
          <span>{t('Zikr Tera & Assignments', 'ዝክረ ተራ እና ምደባ')}</span>
        </NavLink>
        <NavLink to="/admin/mewacho" className={navItemClass} onClick={onNavigate}>
          <Wallet className="w-4 h-4 shrink-0" />
          <span>{t('Mewacho & Financial Reports', 'መዋጮ እና የፋይናንስ ሪፖርት')}</span>
        </NavLink>
        <NavLink to="/admin/library" className={navItemClass} onClick={onNavigate}>
          <BookOpen className="h-4 w-4 shrink-0" />
          <span>{t('Metsahft & Zema', 'መጻሕፍት እና ዜማ')}</span>
        </NavLink>
        <NavLink
          to="/admin/daily-liturgical"
          className={navItemClass}
          onClick={onNavigate}
        >
          <CalendarCheck className="h-4 w-4 shrink-0" />
          <span>{t('Daily Synaxarium & Misbak', 'የዕለቱ ስንክሳር እና ምስባክ')}</span>
        </NavLink>
        <NavLink
          to="/admin/site-identity"
          className={navItemClass}
          onClick={onNavigate}
        >
          <Globe className="h-4 w-4 shrink-0" />
          <span>{t('Website Name & Branding', 'የድረ-ገጽ ስም እና መለያ')}</span>
        </NavLink>
        <NavLink to="/admin/content" className={navItemClass} onClick={onNavigate}>
          <FileText className="h-4 w-4 shrink-0" />
          <span>{t('CMS & Announcements', 'ይዘት እና ማስታወቂያዎች')}</span>
        </NavLink>
        <NavLink
          to="/admin/notifications"
          className={navItemClass}
          onClick={onNavigate}
        >
          <Send className="h-4 w-4 shrink-0" />
          <span>{t('Telegram & Notifications', 'ቴሌግራም እና ማሳወቂያዎች')}</span>
        </NavLink>
        <NavLink to="/admin/audit-logs" className={navItemClass} onClick={onNavigate}>
          <ScrollText className="h-4 w-4 shrink-0" />
          <span>{t('Audit Logs', 'የድርጊት መዝገብ')}</span>
        </NavLink>
      </>
    ) : null;

    const financeControlSection =
      !isAdmin && hasFinanceTerm ? (
        <>
          <div className="px-3 pt-4 pb-1 flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-burgundy-800">
              {t('Finance & Mewacho Control', 'የገንዘብ እና መዋጮ ቁጥጥር')}
            </p>
            <span className="shrink-0 rounded-full bg-sacredGold-500/25 border border-sacredGold-500/40 px-2 py-0.5 text-[10px] font-bold text-burgundy-900">
              {t(`${currentEthYear} E.C. Term`, `${currentEthYear} ዓ.ም. የሥራ ዘመን`)}
            </span>
          </div>
          <NavLink
            to="/dashboard/finance-control"
            className={navItemClass}
            onClick={onNavigate}
          >
            <Wallet className="w-4 h-4 shrink-0" />
            <span>{t('Verify & Finance Reports', 'መዋጮ ማረጋገጫ እና ሪፖርት')}</span>
          </NavLink>
        </>
      ) : null;

    const attendanceSection = isOfficer ? (
      <>
        <div className="px-3 pt-4 pb-1 flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-sacredGold-600">
            {isAdmin
              ? t('Attendance Module', 'የክትትል ክፍል')
              : t('Attendance Control', 'የመገኘት ቁጥጥር')}
          </p>
          {!isAdmin && hasAttendanceTerm && (
            <span className="shrink-0 rounded-full bg-sacredGold-500/25 border border-sacredGold-500/40 px-2 py-0.5 text-[10px] font-bold text-burgundy-900">
              {t(`${currentEthYear} E.C. Term`, `${currentEthYear} ዓ.ም. የሥራ ዘመን`)}
            </span>
          )}
        </div>
        <NavLink
          to="/dashboard/attendance"
          className={navItemClass}
          onClick={onNavigate}
        >
          <ClipboardCheck className="h-4 w-4 shrink-0" />
          <span>{t('Record & Reports', 'መገኘት መመዝገቢያ')}</span>
        </NavLink>
      </>
    ) : null;

    const deaconSection = (
      <>
        <p
          className={`px-3 ${isAdmin ? 'pt-4' : ''} pb-1 text-[11px] font-bold uppercase tracking-wider text-sacredGold-600`}
        >
          {isAdmin
            ? t('Personal Deacon View', 'የግል ዲያቆን ገጽ')
            : t('Deacon Workspace', 'የዲያቆናት ገጽ')}
        </p>
        <NavLink to="/dashboard" end className={navItemClass} onClick={onNavigate}>
          <LayoutDashboard className="h-4 w-4 shrink-0" />
          <span>{t('Overview & Zikr Tera', 'ዋና ዳሽቦርድ')}</span>
        </NavLink>
        <NavLink to="/dashboard/zikr-tera" className={navItemClass} onClick={onNavigate}>
          <CalendarCheck2 className="w-4 h-4 shrink-0" />
          <span>{t('Zikr Tera Schedule', 'የዝክረ ተራ መርሐ ግብር')}</span>
        </NavLink>
        <NavLink to="/dashboard/library" className={navItemClass} onClick={onNavigate}>
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>{t('Metsahft & Zema', 'መጻሕፍት እና ዜማ')}</span>
        </NavLink>
        <NavLink to="/dashboard/mewacho" className={navItemClass} onClick={onNavigate}>
          <Wallet className="w-4 h-4 shrink-0" />
          <span>{t('My Mewacho', 'የእኔ መዋጮ')}</span>
        </NavLink>
        <NavLink to="/dashboard/profile" className={navItemClass} onClick={onNavigate}>
          <UserCog className="h-4 w-4 shrink-0" />
          <span>{t('Profile & Password', 'መገለጫ እና የይለፍ ቃል')}</span>
        </NavLink>
        <NavLink to="/dashboard/telegram" className={navItemClass} onClick={onNavigate}>
          <Send className="h-4 w-4 shrink-0" />
          <span>{t('Link Telegram', 'ቴሌግራም ማገናኛ')}</span>
        </NavLink>
        <NavLink to="/dashboard/my-attendance" className={navItemClass} onClick={onNavigate}>
          <CalendarCheck className="h-4 w-4 shrink-0" />
          <span>{t('My Attendance', 'የእኔ መገኘት')}</span>
        </NavLink>
      </>
    );

    return (
      <div className="space-y-1">
        {isAdmin ? (
          <>
            {adminSection}
            {attendanceSection}
            {deaconSection}
          </>
        ) : (
          <>
            {deaconSection}
            {financeControlSection}
            {attendanceSection}
          </>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-parchment-100 via-parchment-100 to-parchment-200/40 text-ink-900 flex flex-col overflow-x-clip">
      <div className="h-1.5 w-full tilet-border print:hidden" />

      <header className="sticky top-0 z-40 border-b border-parchment-300/90 bg-parchment-50/95 backdrop-blur-md shadow-xs print:hidden">
        <div className="mx-auto max-w-7xl px-2.5 sm:px-6 lg:px-8 h-16 sm:h-auto sm:min-h-16 sm:py-2 flex items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-parchment-300 bg-white text-burgundy-900 hover:bg-parchment-200 shadow-2xs"
              aria-label={t('Open portal navigation', 'ምናሌውን ክፈት')}
              aria-expanded={drawerOpen}
            >
              <Menu className="h-5 w-5" />
            </button>
            <img
              src="/icons/mahbere-logo.png"
              alt={siteTitle}
              className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-full object-cover border border-[#B8860B] bg-white shadow-sm"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <p className="font-serif text-sm sm:text-base lg:text-lg font-bold text-burgundy-900 leading-tight sm:leading-snug">
                  <span className="sm:hidden line-clamp-1 font-bold text-sm">
                    {shortTitle}
                  </span>
                  <span className="hidden sm:block">{siteTitle}</span>
                </p>
                <span
                  className={`hidden md:inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                    isAdmin
                      ? 'bg-burgundy-800 text-sacredGold-400'
                      : isOfficer
                        ? 'bg-olive-800 text-white'
                        : 'bg-parchment-200 text-ink-800'
                  }`}
                >
                  {roleLabel}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-ink-700 truncate">
                {user
                  ? formatDeaconName(user.fullName, user.fullNameAm, {
                      title: user.title,
                      titleAm: user.titleAm,
                      role: user.role,
                      lang,
                    })
                  : ''}{' '}
                · {roleLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0 relative">
            <ThemeToggleButton className="h-9 w-9 sm:min-h-[40px] sm:min-w-[40px] rounded-xl p-1.5" />

            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex h-9 sm:min-h-[40px] items-center gap-1 rounded-xl border border-parchment-300 bg-white px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-bold text-burgundy-900 hover:bg-parchment-200"
              aria-label={t('Switch to Amharic', 'ወደ እንግሊዝኛ ቀይር')}
              title={t('Switch Language', 'ቋንቋ ቀይር')}
            >
              <Globe className="w-4 h-4 text-sacredGold-600 shrink-0" />
              <span>{lang === 'am' ? 'English' : 'አማርኛ'}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative inline-flex h-9 w-9 sm:min-h-[40px] sm:min-w-[40px] items-center justify-center rounded-xl border border-parchment-300 bg-white p-1.5 sm:p-2 text-burgundy-900 hover:bg-parchment-200"
                aria-label={t('In-app notifications', 'ማሳወቂያዎች')}
              >
                <Bell className="w-[18px] h-[18px]" strokeWidth={1.75} />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-burgundy-800 px-1 text-[10px] font-bold text-white shadow">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="fixed inset-x-3 top-16 w-auto max-w-md mx-auto sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 rounded-2xl border border-parchment-300 bg-parchment-50 shadow-2xl z-50 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-parchment-200 pb-2">
                    <p className="font-serif text-base sm:text-lg font-bold text-burgundy-900 min-w-0 truncate">
                      {t('Notifications', 'ማሳወቂያዎች')} ({unreadCount})
                    </p>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleMarkAllRead()}
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-olive-800 hover:underline whitespace-nowrap"
                      >
                        <CheckCheck className="w-4 h-4 shrink-0" />
                        {t('Mark all read', 'ሁሉንም አንብቤያለሁ')}
                      </button>
                    )}
                  </div>

                  <div className="max-h-[65vh] sm:max-h-80 overflow-y-auto space-y-2">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-ink-700 py-4 text-center">
                        {t('No notifications yet.', 'እስካሁን ማሳወቂያ የለም።')}
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            if (!n.isRead) void handleMarkRead(n.id);
                          }}
                          className={`rounded-xl border p-3 text-xs cursor-pointer transition-colors ${
                            !n.isRead
                              ? n.priority === 'HIGH'
                                ? 'border-sacredGold-500 bg-sacredGold-400/15'
                                : 'border-burgundy-800/30 bg-white'
                              : 'border-parchment-200 bg-parchment-100/70 opacity-75'
                          }`}
                        >
                          <Link
              to="/"
              onClick={() => setDrawerOpen(false)}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-parchment-300 bg-white px-3 py-2 text-xs font-semibold text-burgundy-900 hover:bg-parchment-200"
            >
              <Home className="h-3.5 w-3.5 text-sacredGold-600" />
              {t('Public Site', 'ዋና ድረ-ገጽ')}
            </Link>
            <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-burgundy-900 break-words">
                              {lang === 'am' ? n.titleAm || n.titleEn : n.titleEn}
                            </span>
                            {!n.isRead && (
                              <span className="h-2 w-2 rounded-full bg-burgundy-800 shrink-0" />
                            )}
                          </div>
                          <p className="mt-1 text-ink-800 break-words">
                            {lang === 'am' ? n.bodyAm || n.bodyEn : n.bodyEn}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/"
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-burgundy-900 hover:bg-parchment-200"
              title={t('Public Site', 'ዋና ድረ-ገጽ')}
            >
              <Home className="h-3.5 w-3.5" />
              <span>{t('Public Site', 'ድረ-ገጽ')}</span>
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-parchment-300 bg-white px-3 py-1.5 text-xs font-semibold text-ink-800 hover:bg-parchment-200"
              aria-label={t('Sign Out', 'ውጣ')}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t('Sign Out', 'ውጣ')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Portal Drawer (< lg) */}
      <div
        className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-200 ${
          drawerOpen
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!drawerOpen}
      >
        <div
          className="absolute inset-0 bg-black/55 backdrop-blur-[1px]"
          onClick={() => setDrawerOpen(false)}
        />
        <aside
          className={`absolute left-0 top-0 bottom-0 w-76 max-w-[86vw] bg-parchment-50 border-r border-parchment-300 shadow-2xl flex flex-col transition-transform duration-200 ${
            drawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="bg-gradient-to-br from-burgundy-900 to-burgundy-950 text-parchment-50 px-4 py-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-burgundy-800 text-sacredGold-400 border border-sacredGold-500/40 font-serif font-bold">
                {(
                  stripDeaconTitlePrefix(
                    user
                      ? formatDeaconName(user.fullName, user.fullNameAm, {
                          title: user.title,
                          titleAm: user.titleAm,
                          role: user.role,
                          lang,
                        })
                      : 'M',
                    [user?.title, user?.titleAm],
                  ) || 'M'
                ).slice(0, 1)}
              </div>
              <div className="min-w-0">
                <p className="font-serif text-sm font-bold text-parchment-50 truncate">
                  {user
                    ? formatDeaconName(user.fullName, user.fullNameAm, {
                        title: user.title,
                        titleAm: user.titleAm,
                        role: user.role,
                        lang,
                      })
                    : ''}
                </p>
                <span className="inline-flex rounded-full bg-sacredGold-500/20 px-2 py-0.5 text-[10px] font-bold text-sacredGold-300">
                  {roleLabel}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-parchment-100 hover:bg-white/10"
              aria-label={t('Close portal menu', 'ምናሌውን ዝጋ')}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {renderSidebarLinks(() => setDrawerOpen(false))}
          </div>

          <div className="p-3 border-t border-parchment-300 bg-parchment-100 space-y-2">
            {canPromptInstall && (
              <button
                type="button"
                onClick={() => {
                  void promptInstall();
                  setDrawerOpen(false);
                }}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-burgundy-200 bg-white px-3 py-2 text-xs font-semibold text-burgundy-800 hover:bg-parchment-200"
              >
                <Download className="h-3.5 w-3.5 text-sacredGold-600" />
                {t('Install App', 'መተግበሪያውን ይጫኑ')}
              </button>
            )}
            {!canPromptInstall && isIosSafari && (
              <div className="flex items-start gap-2 rounded-xl border border-sacredGold-300/60 bg-white px-3 py-2 text-[11px] leading-snug text-burgundy-800">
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
              <div className="flex items-start justify-between gap-2 rounded-xl border border-sacredGold-300/60 bg-white px-3 py-2 text-[11px] leading-snug text-burgundy-800">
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
            <Link
              to="/"
              onClick={() => setDrawerOpen(false)}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-parchment-300 bg-white px-3 py-2 text-xs font-semibold text-burgundy-900 hover:bg-parchment-200"
            >
              <Home className="h-3.5 w-3.5 text-sacredGold-600" />
              {t('Public Site', 'ዋና ድረ-ገጽ')}
            </Link>
            <div className="flex items-center justify-between gap-2">
              <ThemeToggleButton className="h-[42px] w-[42px] shrink-0 rounded-xl p-2" />
              <button
                type="button"
                onClick={toggleLang}
                className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-parchment-300 bg-white px-3 py-2 text-xs font-bold text-burgundy-900"
              >
                <Globe className="w-4 h-4 text-sacredGold-600" />
                {lang === 'am' ? 'English' : 'አማርኛ'}
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-burgundy-800 px-4 py-2 text-xs font-semibold text-parchment-50"
              >
                <LogOut className="w-[18px] h-[18px]" strokeWidth={1.75} />
                {t('Sign Out', 'ውጣ')}
              </button>
            </div>
          </div>
        </aside>
      </div>

      <div className="flex-1 mx-auto w-full max-w-7xl px-3 sm:px-6 lg:px-8 pt-5 pb-24 lg:py-8 grid gap-6 lg:gap-8 lg:grid-cols-12 print:block print:p-0">
        <aside className="hidden lg:block lg:col-span-3 print:hidden">
          <div className="sticky top-24 rounded-2xl border border-parchment-300 bg-parchment-50 p-4 shadow-sm space-y-3">
            <div className="flex items-center gap-2.5 border-b border-parchment-200 pb-3">
              <img
                src="/icons/mahbere-logo.png"
                alt={siteTitle}
                className="h-10 w-10 shrink-0 rounded-full object-cover border border-[#B8860B] bg-white shadow-xs"
              />
              <p className="font-serif text-sm sm:text-base font-bold text-burgundy-900 leading-snug">
                {siteTitle}
              </p>
            </div>
            {renderSidebarLinks()}
          </div>
        </aside>

        <section className="lg:col-span-9 min-w-0">{children}</section>
      </div>

      {/* Mobile Bottom Quick-Navigation Bar (< lg) */}
      <nav
        aria-label={t('Quick mobile navigation', 'ፈጣን የሞባይል ምናሌ')}
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-parchment-300 bg-parchment-50/95 backdrop-blur-md shadow-[0_-4px_20px_rgba(0,0,0,0.08)] print:hidden"
      >
        <div className="flex items-stretch justify-around max-w-xl mx-auto">
          {isAdmin ? (
            <>
              <NavLink to="/admin" end className={bottomNavItemClass}>
                {({ isActive }) => (
                  <>
                    <Shield className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.25 : 1.75} />
                    <span className="truncate">{t('Admin', 'አስተዳደር')}</span>
                  </>
                )}
              </NavLink>
              <NavLink to="/admin/deacons" className={bottomNavItemClass}>
                {({ isActive }) => (
                  <>
                    <UserCheck className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.25 : 1.75} />
                    <span className="truncate">{t('Deacons', 'ዲያቆናት')}</span>
                  </>
                )}
              </NavLink>
              <NavLink to="/admin/zikr-tera" className={bottomNavItemClass}>
                {({ isActive }) => (
                  <>
                    <CalendarCheck2 className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.25 : 1.75} />
                    <span className="truncate">{t('Zikr Tera', 'ዝክረ ተራ')}</span>
                  </>
                )}
              </NavLink>
              <NavLink to="/admin/mewacho" className={bottomNavItemClass}>
                {({ isActive }) => (
                  <>
                    <Wallet className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.25 : 1.75} />
                    <span className="truncate">{t('Finance', 'መዋጮ')}</span>
                  </>
                )}
              </NavLink>
            </>
          ) : (
            <>
              <NavLink to="/dashboard" end className={bottomNavItemClass}>
                {({ isActive }) => (
                  <>
                    <LayoutDashboard className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.25 : 1.75} />
                    <span className="truncate">{t('Home', 'ዋና')}</span>
                  </>
                )}
              </NavLink>
              <NavLink to="/dashboard/zikr-tera" className={bottomNavItemClass}>
                {({ isActive }) => (
                  <>
                    <CalendarCheck2 className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.25 : 1.75} />
                    <span className="truncate">{t('Zikr Tera', 'ዝክረ ተራ')}</span>
                  </>
                )}
              </NavLink>
              <NavLink to="/dashboard/library" className={bottomNavItemClass}>
                {({ isActive }) => (
                  <>
                    <BookOpen className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.25 : 1.75} />
                    <span className="truncate">{t('Library', 'መጻሕፍት')}</span>
                  </>
                )}
              </NavLink>
              <NavLink to="/dashboard/mewacho" className={bottomNavItemClass}>
                {({ isActive }) => (
                  <>
                    <Wallet className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.25 : 1.75} />
                    <span className="truncate">{t('Mewacho', 'መዋጮ')}</span>
                  </>
                )}
              </NavLink>
            </>
          )}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 flex-1 min-h-[56px] px-1 py-1.5 text-[10px] font-semibold text-ink-700 hover:text-burgundy-800"
          >
            <Menu className="w-[18px] h-[18px]" strokeWidth={drawerOpen ? 2.25 : 1.75} />
            <span className="truncate">{t('More', 'ተጨማሪ')}</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

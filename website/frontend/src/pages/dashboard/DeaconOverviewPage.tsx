import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  Send,
  Shield,
  Users,
  Wallet,
} from 'lucide-react';
import {
  formatDeaconName,
  formatDomainStatusLabel,
  formatLocalizedEthiopianDate,
  getTodayLiturgicalDayInfo,
  stripDeaconTitlePrefix,
} from '@mahbere/shared';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { LiveEthiopianDateBadge } from '../../components/LiveEthiopianDateBadge';
import {
  announcementsApi,
  mewachoApi,
  notificationsApi,
  zikrTeraApi,
  type InAppNotificationDto,
  type MewachoContributionDto,
  type MewachoSummaryDto,
  type PrivateAnnouncementDto,
  type ZikrTeraEventDto,
} from '../../lib/api';

export function DeaconOverviewPage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const todayInfo = getTodayLiturgicalDayInfo();
  const [upcoming, setUpcoming] = useState<ZikrTeraEventDto | null>(null);
  const [mewachoList, setMewachoList] = useState<MewachoContributionDto[]>([]);
  const [mewachoSummary, setMewachoSummary] = useState<MewachoSummaryDto | null>(
    null,
  );
  const [notifications, setNotifications] = useState<InAppNotificationDto[]>([]);
  const [announcements, setAnnouncements] = useState<PrivateAnnouncementDto[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    try {
      const [zRes, mRes, nRes, aRes] = await Promise.all([
        zikrTeraApi.getUpcoming(),
        mewachoApi.getMy(),
        notificationsApi.list(),
        announcementsApi.list(),
      ]);
      setUpcoming(zRes.upcoming);
      setMewachoList(mRes.contributions);
      setMewachoSummary(mRes.summary);
      setNotifications(nRes.notifications.filter((n) => !n.isRead).slice(0, 5));
      setAnnouncements(aRes.announcements);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  return (
    <div className="space-y-5 sm:space-y-6">
      {user?.role === 'ADMIN' && (
        <div className="rounded-2xl border border-sacredGold-500/40 bg-gradient-to-r from-burgundy-900 to-burgundy-950 px-4 py-3.5 sm:px-5 sm:py-4 text-parchment-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-sacredGold-400">
              {t('Administrator Session', 'የአስተዳዳሪ ክፍለ ጊዜ')}
            </p>
            <p className="text-xs sm:text-sm text-parchment-100 mt-0.5">
              {t(
                'You are currently viewing your personal Deacon Overview.',
                'በአሁኑ ጊዜ የግል ዲያቆን ዳሽቦርድዎን እየተመለከቱ ነው።',
              )}
            </p>
          </div>
          <Link
            to="/admin"
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-sacredGold-500 px-4 py-2 text-xs font-bold text-burgundy-950 hover:bg-sacredGold-400"
          >
            <Shield className="w-4 h-4 shrink-0" />
            <span>{t('Open Admin Overview', 'ወደ አስተዳዳሪ ዳሽቦርድ')}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </Link>
        </div>
      )}

      {/* Modern Hero Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#3d0a14] via-burgundy-900 to-[#22050b] p-5 sm:p-7 text-parchment-50 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sacredGold-400/40 bg-black/25 px-3 py-1 text-[11px] font-semibold text-sacredGold-300">
              {lang === 'am'
                ? `${todayInfo.weekdayNameAm}፣ ${todayInfo.formattedGeezAm}`
                : `${todayInfo.weekdayNameEn}, ${todayInfo.formattedEn}`}
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-parchment-50 break-words">
              {t('Welcome,', 'እንኳን ደህና መጡ፣')}{' '}
              {user
                ? formatDeaconName(user.fullName, user.fullNameAm, {
                    title: user.title,
                    titleAm: user.titleAm,
                    role: user.role,
                    lang,
                  })
                : ''}
            </h1>
            <p className="text-xs sm:text-sm text-parchment-200/85">
              {t(
                'Private Mahbere service coordination, Zikr Tera & Mewacho hub',
                'የማኅበሩ አገልግሎት፣ የዝክረ ተራ እና የመዋጮ መከታተያ ማዕከል',
              )}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <Link
              to="/dashboard/zikr-tera"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-semibold text-parchment-50 backdrop-blur-sm border border-white/15"
            >
              <CalendarCheck2 className="w-4 h-4 text-sacredGold-300 shrink-0" />
              {t('Zikr Tera', 'ዝክረ ተራ')}
            </Link>
            <Link
              to="/dashboard/library"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-semibold text-parchment-50 backdrop-blur-sm border border-white/15"
            >
              <BookOpen className="w-4 h-4 text-sacredGold-300 shrink-0" />
              {t('Library', 'መጻሕፍት')}
            </Link>
            <Link
              to="/dashboard/mewacho"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sacredGold-500 hover:bg-sacredGold-400 px-3.5 py-2 text-xs font-bold text-burgundy-950 shadow-sm"
            >
              <Wallet className="w-4 h-4 shrink-0" />
              {t('Pay Mewacho', 'መዋጮ ክፈል')}
            </Link>
          </div>
        </div>
      </div>

      <LiveEthiopianDateBadge
        variant="card"
        calendarHref="/dashboard/zikr-tera"
      />

      {/* Unread Notifications */}
      {notifications.length > 0 && (
        <div className="rounded-2xl border border-burgundy-800/30 bg-white p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-serif text-lg sm:text-xl font-bold text-burgundy-900 flex items-center gap-2">
              <Bell className="h-5 w-5 text-sacredGold-600 shrink-0" />
              {t('Unread Notifications', 'ያልተነበቡ ማሳወቂያዎች')} ({notifications.length})
            </p>
            <button
              type="button"
              onClick={() => void notificationsApi.markAllRead().then(loadDashboard)}
              className="min-h-[36px] text-xs font-semibold text-olive-800 hover:underline"
            >
              {t('Mark all read', 'ሁሉንም አንብቤያለሁ')}
            </button>
          </div>
          <div className="space-y-2">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-xl border p-3.5 text-xs flex items-start justify-between gap-3 ${
                  n.priority === 'HIGH'
                    ? 'border-sacredGold-500 bg-sacredGold-400/15'
                    : 'border-parchment-200 bg-parchment-50'
                }`}
              >
                <div className="min-w-0">
                  <p className="font-bold text-burgundy-900 break-words">
                    {lang === 'am' ? n.titleAm || n.titleEn : n.titleEn}
                  </p>
                  <p className="mt-1 text-ink-800 break-words">
                    {lang === 'am' ? n.bodyAm || n.bodyEn : n.bodyEn}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void notificationsApi.markRead(n.id).then(loadDashboard)
                  }
                  className="shrink-0 min-h-[36px] px-2 text-[11px] font-semibold text-burgundy-800 hover:underline"
                >
                  {t('Dismiss', 'ዝጋ')}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Telegram Link Prompt */}
      {!user?.telegramLink?.isActive && (
        <div className="rounded-2xl border border-sacredGold-500/50 bg-gradient-to-r from-sacredGold-400/20 to-parchment-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-burgundy-800 text-sacredGold-400">
              <Send className="h-4 w-4" />
            </div>
            <div>
              <p className="font-semibold text-sm text-burgundy-900">
                {t('Telegram Account Not Linked', 'የቴሌግራም መለያ አልተገናኘም')}
              </p>
              <p className="text-xs text-ink-700 mt-0.5">
                {t(
                  'Link your Telegram account to receive Amharic Zikr Tera alerts and monthly reminders.',
                  'የዝክረ ተራ ምደባ እና ወርሃዊ ማሳወቂያዎችን በቴሌግራም ለመቀበል መለያዎን ያገናኙ።',
                )}
              </p>
            </div>
          </div>
          <Link
            to="/dashboard/telegram"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-burgundy-800 px-4 py-2 text-xs font-semibold text-parchment-50 hover:bg-burgundy-900"
          >
            {t('Link Telegram Now', 'ቴሌግራም አሁን ያገናኙ')}
          </Link>
        </div>
      )}

      {/* Upcoming Zikr Tera */}
      <div className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-burgundy-900">
            <CalendarCheck2 className="w-5 h-5 text-sacredGold-600 shrink-0" />
            <h2 className="font-serif text-xl sm:text-2xl font-bold">
              {t('Upcoming Monthly Zikr Tera', 'መጪው ወርሃዊ ዝክረ ተራ')}
            </h2>
          </div>
          <Link
            to="/dashboard/zikr-tera"
            className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy-800 hover:underline shrink-0"
          >
            <span>{t('Full Schedule', 'ሙሉ መርሐ ግብር')}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </Link>
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-ink-700">
            {t('Loading schedule...', 'መርሐ ግብሩ በመጫን ላይ...')}
          </p>
        ) : !upcoming ? (
          <p className="mt-4 text-sm text-ink-700">
            {t(
              'No confirmed upcoming Zikr Tera gathering is scheduled yet.',
              'እስካሁን የተረጋገጠ መጪ የዝክረ ተራ መርሐ ግብር የለም።',
            )}
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
              <div className="rounded-xl bg-parchment-50 p-3.5 border border-parchment-200">
                <p className="text-[11px] font-semibold text-ink-700">
                  {t('Ethiopian Date', 'የኢትዮጵያ ቀን')}
                </p>
                <p className="mt-1 font-semibold text-burgundy-900">
                  {formatLocalizedEthiopianDate(
                    {
                      ethiopianYear: upcoming.ethiopianYear,
                      ethiopianMonth: upcoming.ethiopianMonth,
                      ethiopianDay: upcoming.scheduledEthiopianDay,
                    },
                    lang,
                  )}
                </p>
              </div>
              <div className="rounded-xl bg-parchment-50 p-3.5 border border-parchment-200">
                <p className="text-[11px] font-semibold text-ink-700">
                  {t('Gregorian Date (Sunday)', 'የፈረንጆች ቀን (እሑድ)')}
                </p>
                <p className="mt-1 font-semibold text-burgundy-900">
                  {upcoming.gregorianIsoDate}
                </p>
              </div>
              <div className="rounded-xl bg-parchment-50 p-3.5 border border-parchment-200">
                <p className="text-[11px] font-semibold text-ink-700">
                  {t('Status', 'ሁኔታ')}
                </p>
                <p className="mt-1 font-semibold text-olive-800">
                  {formatDomainStatusLabel(upcoming.status, lang)}
                </p>
              </div>
            </div>

            {upcoming.isCurrentUserAssigned && (
              <div className="rounded-xl border border-olive-700/40 bg-olive-800/10 p-4 flex items-start gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-olive-800 shrink-0 mt-0.5" />
                <div className="text-sm text-olive-900">
                  <p className="font-semibold">
                    {t(
                      'You are assigned to serve this upcoming Zikr Tera.',
                      'ለዚህ መጪው ዝክረ ተራ አገልግሎት ተመድበዋል።',
                    )}
                  </p>
                  {upcoming.coServants && upcoming.coServants.length > 0 && (
                    <p className="text-xs mt-1">
                      {t('Co-serving deacons:', 'አብረውዎ የሚያገለግሉት፦')}{' '}
                      {upcoming.coServants
                        .map((d) =>
                          formatDeaconName(d.fullName, d.fullNameAm, {
                            lang,
                          }),
                        )
                        .join(lang === 'am' ? '፣ ' : ', ')}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-ink-700 flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" />
                {t('Assigned Three Deacons', 'የተመደቡት 3 ዲያቆናት')}
              </p>
              <div className="mt-2 grid gap-3 grid-cols-1 md:grid-cols-3">
                {upcoming.assignments.map((a) => {
                  const primaryName = formatDeaconName(
                    a.deacon.fullName,
                    a.deacon.fullNameAm,
                    {
                      title: a.deacon.title,
                      titleAm: a.deacon.titleAm,
                      role: a.deacon.role,
                      lang,
                    },
                  );
                  const initial = (
                    stripDeaconTitlePrefix(primaryName, [
                      a.deacon.title,
                      a.deacon.titleAm,
                    ]) || primaryName
                  ).slice(0, 1);

                  return (
                  <div
                    key={a.id}
                    className="rounded-xl border border-parchment-300 bg-parchment-50 p-3 text-sm flex items-center gap-3"
                  >
                    {a.deacon.avatarUrl ? (
                      <img
                        src={a.deacon.avatarUrl}
                        alt={primaryName}
                        className="h-10 w-10 rounded-full object-cover border border-sacredGold-500/40 shrink-0"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-burgundy-800 text-sacredGold-400 font-serif text-sm font-bold shrink-0">
                        {initial}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-[11px] text-sacredGold-600 font-bold">
                        {t(`Deacon #${a.slotNumber}`, `ዲያቆን #${a.slotNumber}`)}
                      </p>
                      <p className="font-semibold text-burgundy-900 truncate">
                        {primaryName}
                      </p>
                      {(a.deacon.publicTitleAm || a.deacon.publicTitle) && (
                        <p className="text-[11px] text-olive-800 truncate">
                          {lang === 'am'
                            ? a.deacon.publicTitleAm || a.deacon.publicTitle
                            : a.deacon.publicTitle || a.deacon.publicTitleAm}
                        </p>
                      )}
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* My Mewacho Summary */}
      <div className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-burgundy-900">
            <Wallet className="w-5 h-5 text-sacredGold-600 shrink-0" />
            <h2 className="font-serif text-xl sm:text-2xl font-bold">
              {t('My Mewacho Summary', 'የእኔ የመዋጮ ማጠቃለያ')}
            </h2>
          </div>
          <Link
            to="/dashboard/mewacho"
            className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy-800 hover:underline shrink-0"
          >
            <span>{t('Manage Mewacho', 'መዋጮ ክፈል / ዝርዝር')}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </Link>
        </div>

        {mewachoSummary ? (
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
            <div className="rounded-xl bg-parchment-50 p-3.5 border border-parchment-200">
              <p className="text-[11px] font-semibold text-ink-700">
                {t('Total Verified', 'ጠቅላላ የተረጋገጠ')}
              </p>
              <p className="mt-1 font-serif text-xl sm:text-2xl font-bold text-olive-800">
                {mewachoSummary.totalPaidAmount.toLocaleString()}{' '}
                {lang === 'am' && mewachoSummary.currency === 'ETB'
                  ? 'ብር'
                  : mewachoSummary.currency}
              </p>
            </div>
            <div className="rounded-xl bg-parchment-50 p-3.5 border border-parchment-200">
              <p className="text-[11px] font-semibold text-ink-700">
                {t('Paid Months', 'የተከፈሉ ወራት')}
              </p>
              <p className="mt-1 font-serif text-xl sm:text-2xl font-bold text-burgundy-900">
                {mewachoSummary.paidCount}
              </p>
            </div>
            <div className="rounded-xl bg-parchment-50 p-3.5 border border-parchment-200">
              <p className="text-[11px] font-semibold text-ink-700">
                {t('Pending', 'በመጠባበቅ ላይ')}
              </p>
              <p className="mt-1 font-serif text-xl sm:text-2xl font-bold text-amber-700">
                {mewachoSummary.pendingCount}
              </p>
            </div>
            <div className="rounded-xl bg-parchment-50 p-3.5 border border-parchment-200">
              <p className="text-[11px] font-semibold text-ink-700">
                {t('Overdue / Rejected', 'ያለፈበት / ውድቅ')}
              </p>
              <p className="mt-1 font-serif text-xl sm:text-2xl font-bold text-red-700">
                {mewachoSummary.overdueCount}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-ink-700">
            {t('Loading Mewacho summary...', 'የመዋጮ መረጃ በመጫን ላይ...')}
          </p>
        )}

        {mewachoList.length > 0 && (
          <div className="text-xs text-ink-700 border-t border-parchment-200 pt-3">
            {t('Latest entry:', 'የመጨረሻው መዋጮ፦')}{' '}
            <strong className="text-burgundy-900">
              {formatLocalizedEthiopianDate(
                {
                  ethiopianYear: mewachoList[0]!.ethiopianYear,
                  ethiopianMonth: mewachoList[0]!.ethiopianMonth,
                },
                lang,
              )}
            </strong>{' '}
            — {mewachoList[0]!.amount}{' '}
            {lang === 'am' && mewachoList[0]!.currency === 'ETB'
              ? 'ብር'
              : mewachoList[0]!.currency}{' '}
            ({formatDomainStatusLabel(mewachoList[0]!.status, lang)})
          </div>
        )}
      </div>

      {/* Private Announcements */}
      <div className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2 text-burgundy-900">
          <Bell className="h-5 w-5 text-sacredGold-600 shrink-0" />
          <h2 className="font-serif text-xl sm:text-2xl font-bold">
            {t('Private Announcements', 'የውስጥ ማስታወቂያዎች')}
          </h2>
        </div>

        {announcements.length === 0 ? (
          <p className="mt-4 text-sm text-ink-700">
            {t('No private announcements at the moment.', 'በአሁኑ ጊዜ የውስጥ ማስታወቂያ የለም።')}
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {announcements.map((a) => (
              <article
                key={a.id}
                className="rounded-xl border border-parchment-200 bg-parchment-50 p-4"
              >
                <h3 className="font-semibold text-burgundy-900">
                  {lang === 'am' ? a.titleAm || a.titleEn : a.titleEn}
                </h3>
                <p className="mt-2 text-sm text-ink-800 leading-relaxed whitespace-pre-line">
                  {lang === 'am' ? a.bodyAm || a.bodyEn : a.bodyEn}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

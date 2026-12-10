import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  Coins,
  Globe,
  Send,
  Shield,
  Users,
} from 'lucide-react';
import {
  formatDeaconName,
  formatDomainStatusLabel,
  formatLocalizedEthiopianDate,
  getTodayLiturgicalDayInfo,
  type AccountStatus,
} from '@mahbere/shared';
import { useLanguage } from '../../i18n/LanguageContext';
import { LiveEthiopianDateBadge } from '../../components/LiveEthiopianDateBadge';
import { adminApi, type ZikrTeraEventDto } from '../../lib/api';

export function AdminOverviewPage() {
  const { lang, t } = useLanguage();
  const todayInfo = getTodayLiturgicalDayInfo();
  const [stats, setStats] = useState<{
    deaconsByStatus: Record<AccountStatus, number>;
    telegramLinkRate: number;
    telegramLinkedCount: number;
    approvedTotal: number;
    attendanceRate: number;
    upcomingZikrTera: ZikrTeraEventDto | null;
  } | null>(null);

  useEffect(() => {
    adminApi.getOverview().then(setStats);
  }, []);

  if (!stats) {
    return (
      <div className="rounded-2xl border border-parchment-300 bg-white p-6 text-sm">
        {t('Loading administrator overview...', 'የአስተዳዳሪ ማጠቃለያ በመጫን ላይ...')}
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Modern Admin Control Center Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#3d0a14] via-burgundy-900 to-[#1f050a] p-5 sm:p-7 text-parchment-50 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sacredGold-500 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-burgundy-950">
                <Shield className="h-3.5 w-3.5" />
                {t('Administrator Control Center', 'የአስተዳዳሪ መቆጣጠሪያ ማዕከል')}
              </span>
              <span className="inline-flex rounded-full border border-white/20 bg-black/25 px-3 py-1 text-[11px] font-medium text-parchment-100">
                {lang === 'am'
                  ? `${todayInfo.weekdayNameAm}፣ ${todayInfo.formattedGeezAm}`
                  : `${todayInfo.weekdayNameEn}, ${todayInfo.formattedEn}`}
              </span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight pt-1">
              {t('Administrator Overview', 'የአስተዳዳሪ ዋና ገጽ')}
            </h1>
            <p className="text-xs sm:text-sm text-parchment-200/85">
              {t(
                'Manage deacon approvals, Zikr Tera, Mewacho finance, library, and daily readings',
                'የዲያቆናት ማጽደቂያ፣ ዝክረ ተራ፣ መዋጮ እና ፋይናንስ፣ መጻሕፍት እና የዕለቱ ስንክሳር',
              )}
            </p>
          </div>

          <Link
            to="/admin/deacons"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-sacredGold-500 px-4 py-2.5 text-xs font-bold text-burgundy-950 shadow-md hover:bg-sacredGold-400"
          >
            <span>{t('Manage Deacons & Approvals', 'ዲያቆናትን አጽድቅ / አስተዳድር')}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </Link>
        </div>
      </div>

      <LiveEthiopianDateBadge
        variant="card"
        calendarHref="/admin/zikr-tera"
      />

      {/* KPI Cards */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase text-ink-700">
              {t('Pending Approvals', 'ማጽደቂያ የሚጠብቁ')}
            </p>
            <Clock className="h-4 w-4 text-amber-600 shrink-0" />
          </div>
          <p className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-amber-700">
            {stats.deaconsByStatus.PENDING}
          </p>
        </div>

        <div className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase text-ink-700">
              {t('Approved Members', 'የጸደቁ አባላት')}
            </p>
            <Users className="h-4 w-4 text-olive-800 shrink-0" />
          </div>
          <p className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-olive-800">
            {stats.deaconsByStatus.APPROVED}
          </p>
        </div>

        <div className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase text-ink-700">
              {t('Telegram Linked', 'ቴሌግራም የተገናኙ')}
            </p>
            <Send className="h-4 w-4 text-burgundy-800 shrink-0" />
          </div>
          <p className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-burgundy-900">
            {stats.telegramLinkRate}%
          </p>
          <p className="text-[11px] text-ink-700 mt-0.5">
            {stats.telegramLinkedCount} / {stats.approvedTotal}{' '}
            {t('linked', 'ተገናኝተዋል')}
          </p>
        </div>

        <div className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase text-ink-700">
              {t('Attendance Rate', 'የመገኘት ምጣኔ')}
            </p>
            <CheckCircle2 className="h-4 w-4 text-olive-800 shrink-0" />
          </div>
          <p className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-burgundy-900">
            {stats.attendanceRate}%
          </p>
        </div>
      </div>

      {/* Quick Admin Modules Grid */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-3">
        <Link
          to="/admin/zikr-tera"
          className="rounded-2xl border border-parchment-300 bg-white p-4 flex items-center gap-3 hover:border-burgundy-800/50 hover:shadow-sm transition-all min-h-[64px]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-burgundy-800/10 text-burgundy-900">
            <CalendarClock className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-burgundy-900 truncate">
              {t('Zikr Tera Assignments', 'ዝክረ ተራ ምደባ')}
            </p>
            <p className="text-[11px] text-ink-700 truncate">
              {t('Assign 3 deacons', '3 ዲያቆናትን መድብ')}
            </p>
          </div>
        </Link>

        <Link
          to="/admin/mewacho"
          className="rounded-2xl border border-parchment-300 bg-white p-4 flex items-center gap-3 hover:border-burgundy-800/50 hover:shadow-sm transition-all min-h-[64px]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sacredGold-500/20 text-burgundy-900">
            <Coins className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-burgundy-900 truncate">
              {t('Mewacho & Finance', 'መዋጮ እና ፋይናንስ')}
            </p>
            <p className="text-[11px] text-ink-700 truncate">
              {t('Verify & Reports', 'ማረጋገጫ እና ሪፖርት')}
            </p>
          </div>
        </Link>

        <Link
          to="/admin/notifications"
          className="rounded-2xl border border-parchment-300 bg-white p-4 flex items-center gap-3 hover:border-burgundy-800/50 hover:shadow-sm transition-all min-h-[64px]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-olive-800/10 text-olive-800">
            <Send className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-burgundy-900 truncate">
              {t('Test Notifications', 'የማሳወቂያ ሙከራ')}
            </p>
            <p className="text-[11px] text-ink-700 truncate">
              {t('In-App & Telegram', 'ውስጥ እና ቴሌግራም')}
            </p>
          </div>
        </Link>

        <Link
          to="/admin/library"
          className="rounded-2xl border border-parchment-300 bg-white p-4 flex items-center gap-3 hover:border-burgundy-800/50 hover:shadow-sm transition-all min-h-[64px]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-burgundy-800/10 text-burgundy-900">
            <BookOpen className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-burgundy-900 truncate">
              {t('Metsahft & Zema', 'መጻሕፍት እና ዜማ')}
            </p>
            <p className="text-[11px] text-ink-700 truncate">
              {t('Upload books & audio', 'መጻሕፍት እና ድምጽ ጫን')}
            </p>
          </div>
        </Link>

        <Link
          to="/admin/daily-liturgical"
          className="rounded-2xl border border-parchment-300 bg-white p-4 flex items-center gap-3 hover:border-burgundy-800/50 hover:shadow-sm transition-all min-h-[64px]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sacredGold-500/20 text-burgundy-900">
            <CalendarCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-burgundy-900 truncate">
              {t('Daily Synaxarium', 'የዕለቱ ስንክሳር')}
            </p>
            <p className="text-[11px] text-ink-700 truncate">
              {t('Misbak & readings', 'ምስባክ እና መታሰቢያ')}
            </p>
          </div>
        </Link>

        <Link
          to="/admin/site-identity"
          className="rounded-2xl border border-parchment-300 bg-white p-4 flex items-center gap-3 hover:border-burgundy-800/50 hover:shadow-sm transition-all min-h-[64px]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-olive-800/10 text-olive-800">
            <Globe className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-burgundy-900 truncate">
              {t('Website Branding', 'የድረ-ገጽ መለያ')}
            </p>
            <p className="text-[11px] text-ink-700 truncate">
              {t('Name & Hero text', 'ስም እና የመግቢያ ጽሑፍ')}
            </p>
          </div>
        </Link>

        <Link
          to="/admin/committee"
          className="rounded-2xl border border-parchment-300 bg-white p-4 flex items-center gap-3 hover:border-burgundy-800/50 hover:shadow-sm transition-all min-h-[64px]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sacredGold-500/20 text-burgundy-900">
            <Award className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-burgundy-900 truncate">
              {t('Yearly Committee', 'የዓመቱ ኃላፊዎች')}
            </p>
            <p className="text-[11px] text-ink-700 truncate">
              {t('Finance & Attendance terms', 'የገንዘብ እና ክትትል ምደባ')}
            </p>
          </div>
        </Link>
      </div>

      {/* Next Scheduled Zikr Tera */}
      <div className="rounded-2xl border border-parchment-300 bg-white p-5 sm:p-6 shadow-sm">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-burgundy-900">
          {t('Next Scheduled Zikr Tera', 'ቀጣዩ የዝክረ ተራ መርሐ ግብር')}
        </h2>
        {stats.upcomingZikrTera ? (
          <div className="mt-3 text-sm space-y-2">
            <p className="font-semibold">
              {t('Ethiopian:', 'የኢትዮጵያ ቀን፦')}{' '}
              {formatLocalizedEthiopianDate(
                {
                  ethiopianYear: stats.upcomingZikrTera.ethiopianYear,
                  ethiopianMonth: stats.upcomingZikrTera.ethiopianMonth,
                  ethiopianDay: stats.upcomingZikrTera.scheduledEthiopianDay,
                },
                lang,
              )}{' '}
              — {t('Gregorian:', 'የፈረንጆች ቀን፦')}{' '}
              {stats.upcomingZikrTera.gregorianIsoDate ??
                String(stats.upcomingZikrTera.gregorianIsoDate)}{' '}
              ({formatDomainStatusLabel(stats.upcomingZikrTera.status, lang)})
            </p>
            <p className="text-ink-700">
              {t('Assigned Deacons:', 'የተመደቡ ዲያቆናት፦')}{' '}
              {stats.upcomingZikrTera.assignments.length > 0
                ? stats.upcomingZikrTera.assignments
                    .map((a) =>
                      formatDeaconName(
                        a.deacon.fullName,
                        a.deacon.fullNameAm,
                        {
                          title: a.deacon.title,
                          titleAm: a.deacon.titleAm,
                          role: a.deacon.role,
                          lang,
                        },
                      ),
                    )
                    .join(lang === 'am' ? '፣ ' : ', ')
                : t('Not yet assigned', 'እስካሁን አልተመደቡም')}
            </p>
          </div>
        ) : (
          <p className="mt-3 text-sm text-ink-700">
            {t(
              'No upcoming Zikr Tera gathering created yet.',
              'እስካሁን የተዘጋጀ መጪ የዝክረ ተራ ጉባኤ የለም።',
            )}
          </p>
        )}
      </div>
    </div>
  );
}

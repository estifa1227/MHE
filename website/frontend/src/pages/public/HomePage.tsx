import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MAHBERE_BRANDING,
  formatDeaconName,
  stripDeaconTitlePrefix,
} from '@mahbere/shared';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CalendarHeart,
  Church,
  Download,
  Newspaper,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useSiteIdentity } from '../../context/SiteIdentityContext';
import { usePWAInstall } from '../../hooks/usePwaInstall';
import { ContactSocialSection } from '../../components/ContactSocialSection';
import { LiveEthiopianDateBadge } from '../../components/LiveEthiopianDateBadge';
import {
  getOrthodoxFastingForDate,
} from '../../utils/ethiopianCalendar';
import {
  publicApi,
  type DailyLiturgicalResponse,
  type PublicOverviewResponse,
} from '../../lib/api';
import { mergeMissionsWithFallback } from '../../lib/missions';

const MISSION_ICONS = [Church, BookOpen, CalendarHeart, Sparkles];

export function HomePage() {
  const { lang, t } = useLanguage();
  const { siteIdentity } = useSiteIdentity();
  const { canPromptInstall, isStandalone, promptInstall } = usePWAInstall();
  const [data, setData] = useState<PublicOverviewResponse | null>(null);
  const [dailyLiturgical, setDailyLiturgical] =
    useState<DailyLiturgicalResponse | null>(null);
  const [synaxariumModalOpen, setSynaxariumModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const heroTitle = t(siteIdentity.heroTitleEn, siteIdentity.heroTitleAm);
  const heroSubtitle = t(
    siteIdentity.heroSubtitleEn,
    siteIdentity.heroSubtitleAm,
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      publicApi.getOverview().catch(() => null),
      publicApi.getDailyLiturgical().catch(() => null),
    ])
      .then(([overviewRes, dailyRes]) => {
        if (!active) return;
        setData(overviewRes);
        setDailyLiturgical(dailyRes);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const missions = mergeMissionsWithFallback(
    Array.isArray(data?.missions) ? data.missions : [],
  );
  const aboutItem = Array.isArray(data?.about) ? data.about[0] : undefined;
  const featuredDeacons = Array.isArray(data?.featuredDeacons)
    ? data.featuredDeacons
    : [];
  const activities = Array.isArray(data?.activities) ? data.activities : [];
  const news = Array.isArray(data?.news) ? data.news : [];
  const gallery = Array.isArray(data?.gallery) ? data.gallery : [];
  const dailyDateInfo = dailyLiturgical?.dateInfo;
  const dailyReading = dailyLiturgical?.reading;

  return (
    <div>
      {/* Hero Section */}
      <section className="relative flex min-h-[420px] sm:min-h-[540px] md:min-h-[620px] lg:min-h-[680px] items-center overflow-hidden bg-burgundy-950 text-parchment-50">
        <img
          src="/images/hero-church.jpg"
          alt=""
          aria-hidden="true"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="pointer-events-none absolute inset-0 h-full w-full select-none opacity-100 object-cover object-center"
        />
        {/* Directional left-to-right gradient keeping cathedral domes clear on the right */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#2B0B0E]/80 via-[#2B0B0E]/45 to-[#2B0B0E]/15"
        />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pt-8 pb-10 sm:px-6 md:py-20 lg:px-8">
          <div className="max-w-3xl">
              {heroTitle && (
                <h1 className="hero-enter font-serif text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-parchment-50 leading-tight break-words drop-shadow-sm">
                  {heroTitle}
                </h1>
              )}

              {heroSubtitle && (
                <p className="hero-enter hero-enter-delay-1 mt-4 sm:mt-5 max-w-2xl text-sm sm:text-lg text-parchment-100 leading-relaxed break-words drop-shadow-sm">
                  {heroSubtitle}
                </p>
              )}

              <div className="hero-enter hero-enter-delay-2 mt-6 sm:mt-8 flex flex-wrap gap-3">
                <Link
                  to="/mission"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sacredGold-500 px-5 py-3 text-sm font-semibold text-burgundy-950 shadow-lg hover:bg-sacredGold-400 active:scale-95 transition-all duration-200 hover:-translate-y-0.5"
                >
                  <span>{t('Explore Our Mission', 'ዓላማና ተልዕኮአችንን ይመልከቱ')}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/deacons"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-parchment-100/50 bg-[#1f0a0d]/65 px-5 py-3 text-sm font-semibold text-parchment-50 backdrop-blur-sm shadow-lg hover:bg-[#1f0a0d]/85 active:scale-95 transition-all duration-200 hover:-translate-y-0.5"
                >
                  <Users className="h-4 w-4 text-sacredGold-400" />
                  <span>{t('Meet Our Deacons', 'ዲያቆናቶቻችንን ይወቁ')}</span>
                </Link>
                {canPromptInstall && !isStandalone && (
                  <button
                    type="button"
                    onClick={() => void promptInstall()}
                    className="md:hidden inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-sacredGold-400/70 bg-burgundy-800/90 px-4 py-3 text-sm font-semibold text-sacredGold-300 shadow-lg hover:bg-burgundy-800 active:scale-95 transition-all"
                  >
                    <Download className="h-4 w-4 shrink-0" />
                    <span>{t('Install App', 'መተግበሪያውን ጫን')}</span>
                  </button>
                )}
              </div>

              <div className="mt-5">
                <LiveEthiopianDateBadge variant="hero" />
              </div>
          </div>
        </div>
      </section>

      {/* Daily Ethiopian Orthodox Liturgical Card */}
      {dailyDateInfo && dailyReading && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
          <div
            className={`rounded-2xl border p-6 sm:p-8 shadow-sm ${
              dailyDateInfo?.isPatronSaintDay
                ? 'border-sacredGold-500 bg-gradient-to-br from-parchment-50 to-sacredGold-400/15'
                : 'border-sacredGold-500/50 bg-parchment-50'
            }`}
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-parchment-300 pb-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-800 px-3 py-1 text-xs font-semibold text-sacredGold-400">
                    <CalendarDays className="w-4 h-4 shrink-0" />
                    {t('Daily Ethiopian Orthodox Calendar', 'የዕለቱ ኦርቶዶክሳዊ መታሰቢያ')}
                  </span>
                  {dailyDateInfo?.isPatronSaintDay && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sacredGold-500 px-3 py-1 text-xs font-bold text-burgundy-950">
                      <Star className="w-3.5 h-3.5 shrink-0 fill-current" />
                      {t('17th — Saint Stephen Patron Feast', '፲፯ — የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ መታሰቢያ')}
                    </span>
                  )}
                  {dailyDateInfo?.ethiopianDay === 27 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-burgundy-800 px-3 py-1 text-xs font-bold text-sacredGold-300">
                      <Star className="w-3.5 h-3.5 shrink-0 fill-current" />
                      {t('27th — Medhanealem Cathedral Feast', '፳፯ — የመድኃኔዓለም ካቴድራል በዓል')}
                    </span>
                  )}
                  {(() => {
                    const fast = getOrthodoxFastingForDate(
                      dailyDateInfo.ethiopianYear,
                      dailyDateInfo.ethiopianMonth,
                      dailyDateInfo.ethiopianDay,
                    );
                    const fastLabel = fast
                      ? lang === 'am'
                        ? fast.labelAm
                        : fast.labelEn
                      : lang === 'am'
                        ? dailyReading.fastingLabelAm
                        : dailyReading.fastingLabelEn ||
                          dailyReading.fastingLabelAm;
                    if (!fastLabel) return null;
                    return (
                      <span className="inline-flex items-center rounded-full border border-olive-700/35 bg-olive-800/10 px-3 py-1 text-xs font-semibold text-olive-800 dark:text-[#A3E635]">
                        {fastLabel}
                      </span>
                    );
                  })()}
                </div>
                <h2 className="mt-3 font-serif text-2xl sm:text-3xl font-bold text-burgundy-900">
                  {lang === 'am'
                    ? `${dailyDateInfo.weekdayNameAm}፣ ${dailyDateInfo.formattedGeezAm}`
                    : `${dailyDateInfo.weekdayNameEn}, ${dailyDateInfo.formattedEn}`}
                </h2>
              </div>

              <Link
                to="/daily-calendar"
                className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-burgundy-800/40 bg-white px-4 py-2 text-xs font-semibold text-burgundy-900 hover:bg-parchment-100"
              >
                <span>{t('Browse Daily Calendar', 'የዕለቱን ስንክሳር ይመልከቱ')}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-6 grid gap-4 sm:gap-6 lg:grid-cols-3">
              <div className="rounded-xl border border-parchment-300 bg-white dark:bg-[#14110F] dark:border-[#2E2925] p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-sacredGold-600">
                  {t('Daily Commemoration', 'የቀኑ መታሰቢያ')}
                </p>
                <p className="mt-2 font-serif text-lg sm:text-xl font-bold text-burgundy-900 dark:text-[#F5F0E8] leading-snug">
                  {lang === 'am'
                    ? dailyReading.metasebiyaAmharic
                    : dailyReading.metasebiyaEnglish ||
                      dailyReading.metasebiyaAmharic}
                </p>
              </div>

              <div className="rounded-xl border border-parchment-300 bg-white dark:bg-[#14110F] dark:border-[#2E2925] p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-sacredGold-600">
                  {t('Daily Misbak', 'የቀኑ ምስባክ')}
                </p>
                {dailyReading.misbakGeEz || dailyReading.misbakAmharic ? (
                  <div className="mt-2 space-y-2">
                    {dailyReading.misbakGeEz && (
                      <p className="text-sm font-semibold text-burgundy-900 dark:text-[#F5F0E8] whitespace-pre-line leading-relaxed">
                        {dailyReading.misbakGeEz}
                      </p>
                    )}
                    {dailyReading.misbakAmharic && (
                      <p
                        className={`text-xs text-ink-700 dark:text-[#D6CEC2] leading-relaxed whitespace-pre-line ${
                          dailyReading.misbakGeEz
                            ? 'border-t border-parchment-200 dark:border-[#2E2925] pt-2'
                            : ''
                        }`}
                      >
                        {dailyReading.misbakAmharic}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-ink-700 dark:text-[#B8AFA6]">
                    {t(
                      'Daily Psalm (Misbak) reading for this date is currently unavailable.',
                      'ለዚህ ቀን የቀኑ ምስባክ ለጊዜው አልተገኘም።',
                    )}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-parchment-300 bg-white dark:bg-[#14110F] dark:border-[#2E2925] p-5 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-sacredGold-600">
                    {t('Synaxarium', 'የዕለቱ ስንክሳር')}
                  </p>
                  {dailyReading.synaxariumTitle && (
                    <p className="mt-2 font-semibold text-sm text-burgundy-900 dark:text-[#F5F0E8]">
                      {dailyReading.synaxariumTitle}
                    </p>
                  )}
                  <p className="mt-1.5 text-xs text-ink-700 dark:text-[#D6CEC2] line-clamp-4 leading-relaxed">
                    {dailyReading.synaxariumSummary ||
                      t(
                        'Synaxarium summary for this date is currently unavailable.',
                        'የዕለቱ ዝርዝር ስንክሳር ለጊዜው አልተገኘም።',
                      )}
                  </p>
                </div>

                {dailyReading.synaxariumSummary && (
                  <button
                    type="button"
                    onClick={() => setSynaxariumModalOpen(true)}
                    className="mt-3 self-start inline-flex items-center gap-1 text-xs font-semibold text-[#6B1D24] dark:text-[#F3C64F] hover:underline"
                  >
                    <span>{t('Read Full Synaxarium', 'ሙሉ ስንክሳር ያንብቡ')}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {synaxariumModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
              <div className="max-w-2xl w-full rounded-2xl border border-parchment-300 bg-parchment-50 p-6 sm:p-8 shadow-2xl max-h-[85vh] overflow-y-auto">
                <div className="flex items-start justify-between gap-3 border-b border-parchment-300 pb-3">
                  <div>
                    <p className="text-xs font-bold text-sacredGold-600">
                      {dailyDateInfo.formattedGeezAm}
                    </p>
                    <h3 className="mt-1 font-serif text-2xl font-bold text-burgundy-900">
                      {dailyReading.synaxariumTitle ||
                        dailyReading.metasebiyaAmharic}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSynaxariumModalOpen(false)}
                    className="rounded-lg p-1.5 text-ink-800 hover:bg-parchment-200"
                    aria-label={t('Close', 'ዝጋ')}
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <p className="mt-4 text-sm text-ink-900 leading-relaxed whitespace-pre-line">
                  {dailyReading.synaxariumSummary}
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Introduction */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-8 sm:p-10 shadow-sm">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-widest text-sacredGold-600">
              {t('Who We Are', 'ማንነታችን')}
            </p>
            <h2 className="mt-2 font-serif text-3xl font-bold text-burgundy-900">
              {aboutItem
                ? lang === 'am'
                  ? aboutItem.titleAm
                  : aboutItem.titleEn
                : t(`About ${MAHBERE_BRANDING.shortNameEn}`, `ስለ ${MAHBERE_BRANDING.fullNameAm}`)}
            </h2>
            <p className="mt-4 text-ink-700 leading-relaxed">
              {aboutItem
                ? lang === 'am'
                  ? aboutItem.bodyAm
                  : aboutItem.bodyEn
                : t(
                    `${MAHBERE_BRANDING.fullNameEn} unites deacons in spiritual fellowship, liturgical service, education, and outreach to strengthen parishes and uphold the legacy of Liqe Deacons Saint Stephen.`,
                    `${MAHBERE_BRANDING.fullNameAm} ዲያቆናትን በመንፈሳዊ አንድነት፣ በቤተ ክርስቲያን አገልግሎት፣ በትምህርት እና በበጎ አድራጎት በማስተባበር የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስን መንፈሳዊ ቅርስ ለማስቀጠል ይሠራል።`,
                  )}
            </p>
            <Link
              to="/about"
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-burgundy-800 hover:text-burgundy-950"
            >
              <span>{t('Read full background', 'ሙሉ ታሪካችንን ያንብቡ')}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Four Core Mission Areas */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-sacredGold-600">
              {t('Core Pillars', 'ዋና ዋና ዓላማዎች')}
            </p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-burgundy-900">
              {t('Mission & Objectives', 'ዓላማ እና ተልዕኮ')}
            </h2>
          </div>
          <Link
            to="/mission"
            className="inline-flex items-center gap-1 text-sm font-semibold text-burgundy-800 hover:underline shrink-0"
          >
            <span>{t('View Mission Details', 'ዝርዝር ዓላማዎችን ይመልከቱ')}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </Link>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {missions.slice(0, 4).map((mission, index) => {
            const Icon = MISSION_ICONS[index % MISSION_ICONS.length] ?? Church;
            return (
              <div
                key={mission.slug}
                className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm hover:border-sacredGold-500/60 transition-colors"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-olive-800 text-sacredGold-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-serif text-xl font-bold text-burgundy-900">
                  {lang === 'am' ? mission.titleAm : mission.titleEn}
                </h3>
                <p className="mt-2 text-sm text-ink-700 leading-relaxed">
                  {lang === 'am' ? mission.summaryAm : mission.summaryEn}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured Deacons */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-sacredGold-600">
              {t('Public Recognition', 'የአገልግሎት እውቅና')}
            </p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-burgundy-900">
              {t('Selected Approved Deacons', 'የማኅበሩ ዲያቆናት')}
            </h2>
          </div>
          <Link
            to="/deacons"
            className="inline-flex items-center gap-1 text-sm font-semibold text-burgundy-800 hover:underline shrink-0"
          >
            <span>{t('All Deacons', 'ሁሉም ዲያቆናት')}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </Link>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-8 text-sm text-ink-700">
            {t('Loading public deacon profiles...', 'የዲያቆናት መረጃ በመጫን ላይ...')}
          </div>
        ) : featuredDeacons.length > 0 ? (
          <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 -mx-4 px-4 md:mx-0 md:px-0 md:pb-0 no-scrollbar md:grid md:gap-6 md:grid-cols-2 lg:grid-cols-3">
            {featuredDeacons.map((deacon) => {
              const displayName = formatDeaconName(
                deacon.fullName,
                deacon.fullNameAm,
                {
                  title: deacon.title,
                  titleAm: deacon.titleAm,
                  lang,
                },
              );
              const initial = (
                stripDeaconTitlePrefix(displayName, [
                  deacon.title,
                  deacon.titleAm,
                ]) || displayName
              ).slice(0, 1);

              return (
              <article
                key={deacon.id}
                className="w-[82vw] max-w-[320px] shrink-0 snap-start md:w-auto md:max-w-none rounded-2xl border border-parchment-300 bg-parchment-50 p-5 md:p-6 shadow-sm active:scale-[0.99] transition-transform"
              >
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-burgundy-800 text-sacredGold-400 font-serif text-lg font-bold shrink-0">
                    {initial}
                  </div>
                  <div>
                    <h3 className="font-serif text-xl font-bold text-burgundy-900">
                      {displayName}
                    </h3>
                    {(deacon.publicTitle || deacon.publicTitleAm) && (
                      <p className="text-xs font-semibold text-olive-800">
                        {lang === 'am' && deacon.publicTitleAm
                          ? deacon.publicTitleAm
                          : deacon.publicTitle}
                      </p>
                    )}
                  </div>
                </div>
                {(deacon.publicBio || deacon.publicBioAm) && (
                  <p className="mt-4 text-sm text-ink-700 leading-relaxed line-clamp-3">
                    {lang === 'am' && deacon.publicBioAm
                      ? deacon.publicBioAm
                      : deacon.publicBio}
                  </p>
                )}
              </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-parchment-300 bg-parchment-50 p-8 text-sm text-ink-700">
            {t(
              'Approved deacon profiles curated for public recognition will appear here.',
              'ለሕዝብ እውቅና የተመረጡ የጸደቁ ዲያቆናት መገለጫዎች እዚህ ይታያሉ።',
            )}
          </div>
        )}
      </section>

      {/* Activities, News & Gallery Preview */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-7 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-serif text-2xl font-bold text-burgundy-900">
                {t('Featured Activities', 'ዋና ዋና ተግባራት')}
              </h2>
              <Link
                to="/activities"
                className="text-xs font-semibold text-burgundy-800 hover:underline"
              >
                {t('View all', 'ሁሉንም ይመልከቱ')}
              </Link>
            </div>
            {activities.length > 0 ? (
              <ul className="space-y-4">
                {activities.map((item) => (
                  <li
                    key={item.id}
                    className="border-b border-parchment-200 pb-3 last:border-b-0 last:pb-0"
                  >
                    <h3 className="font-semibold text-ink-900">
                      {lang === 'am' ? item.titleAm : item.titleEn}
                    </h3>
                    <p className="mt-1 text-sm text-ink-700 line-clamp-2">
                      {lang === 'am'
                        ? item.summaryAm ?? item.bodyAm
                        : item.summaryEn ?? item.bodyEn}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-700">
                {t(
                  'Published Mahbere outreach and church support activities will appear here.',
                  'የማኅበሩ የአገልግሎት ተግባራትና ስኬቶች ሲታተሙ እዚህ ይቀርባሉ።',
                )}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-7 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-serif text-2xl font-bold text-burgundy-900 flex items-center gap-2">
                <Newspaper className="h-5 w-5 text-sacredGold-600" />
                <span>{t('Latest News & Announcements', 'የቅርብ ጊዜ ዜናና ማስታወቂያ')}</span>
              </h2>
              <Link
                to="/news"
                className="text-xs font-semibold text-burgundy-800 hover:underline"
              >
                {t('View all', 'ሁሉንም ይመልከቱ')}
              </Link>
            </div>
            {news.length > 0 ? (
              <ul className="space-y-4">
                {news.map((item) => (
                  <li
                    key={item.id}
                    className="border-b border-parchment-200 pb-3 last:border-b-0 last:pb-0"
                  >
                    <Link
                      to={`/news/${item.slug}`}
                      className="font-semibold text-burgundy-900 hover:underline"
                    >
                      {lang === 'am' ? item.titleAm : item.titleEn}
                    </Link>
                    <p className="mt-1 text-sm text-ink-700 line-clamp-2">
                      {lang === 'am'
                        ? item.summaryAm ?? item.bodyAm
                        : item.summaryEn ?? item.bodyEn}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-700">
                {t(
                  'Public announcements and community updates will appear here.',
                  'ይፋዊ የማኅበሩ ማስታወቂያዎችና ዜናዎች ሲታተሙ እዚህ ይታያሉ።',
                )}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Gallery Preview */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-sacredGold-600">
              {t('Visual Heritage', 'የአገልግሎት ምስሎች')}
            </p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-burgundy-900">
              {t('Gallery Preview', 'የፎቶ ማኅደር')}
            </h2>
          </div>
          <Link
            to="/gallery"
            className="inline-flex items-center gap-1 text-sm font-semibold text-burgundy-800 hover:underline shrink-0"
          >
            <span>{t('Open Gallery', 'ሁሉንም ፎቶዎች ይመልከቱ')}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </Link>
        </div>

        {gallery.length > 0 ? (
          <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 -mx-4 px-4 md:mx-0 md:px-0 md:pb-0 no-scrollbar md:grid md:gap-4 md:grid-cols-2 lg:grid-cols-3">
            {gallery.map((item) => (
              <div
                key={item.id}
                className="w-[82vw] max-w-[320px] shrink-0 snap-start md:w-auto md:max-w-none overflow-hidden rounded-2xl border border-parchment-300 bg-parchment-50 shadow-sm active:scale-[0.99] transition-transform"
              >
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={lang === 'am' ? item.titleAm : item.titleEn}
                    className="h-48 w-full object-cover"
                  />
                ) : (
                  <div className="h-48 w-full bg-parchment-200 flex items-center justify-center text-burgundy-800">
                    <img
                      src="/icons/mahbere-logo.png"
                      alt={lang === 'am' ? item.titleAm : item.titleEn}
                      className="h-24 w-24 rounded-full object-cover border border-[#B8860B] bg-white shadow-sm"
                    />
                  </div>
                )}
                <div className="p-4">
                  <p className="font-semibold text-sm text-burgundy-900">
                    {lang === 'am' ? item.titleAm : item.titleEn}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-parchment-300 bg-parchment-50 p-8 text-sm text-ink-700">
            {t(
              'Published gallery photographs of rural church outreach and Mahbere events will appear here.',
              'የማኅበሩ መንፈሳዊ ጉዞዎችና የገጠር አብያተ ክርስቲያናት ድጋፍ ፎቶዎች እዚህ ይቀርባሉ።',
            )}
          </div>
        )}
      </section>

      {/* Contact & Social Media CTA Section */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#E6DFD3] bg-[#FAF7F2]/90 p-5 sm:p-8 shadow-sm dark:bg-[#1C1917]/80 dark:border-[#2E2925] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-sacredGold-600">
                {t('Connect With Us', 'ያግኙን እና ማኅበራዊ ገጾቻችን')}
              </p>
              <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-burgundy-900 dark:text-[#F5F0E8]">
                {t('Contact & Social Media', 'ያግኙን እና ማኅበራዊ ገጾቻችን')}
              </h2>
            </div>
            <Link
              to="/contact"
              className="inline-flex items-center gap-1 text-sm font-semibold text-burgundy-800 hover:underline shrink-0"
            >
              <span>{t('Contact Page', 'ሁሉም የመገኛ አማራጮች')}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </Link>
          </div>
          <ContactSocialSection variant="compact" />
        </div>
      </section>
    </div>
  );
}

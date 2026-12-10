import {
  ArrowUpRight,
  Globe,
  Mail,
  MapPin,
  Phone,
  Send,
  Share2,
  Video,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useSiteIdentity } from '../context/SiteIdentityContext';

const DEFAULT_CATHEDRAL_ADDRESS_EN =
  'Arba Minch De/Me/Medhanealem Cathedral (Arba Minch, Ethiopia)';
const DEFAULT_CATHEDRAL_ADDRESS_AM =
  'አርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል (Arba Minch, Ethiopia)';

export function toSafeHttpUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed || trimmed === '#') return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function toSafeTelHref(raw?: string | null): string | null {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed) return null;
  const cleaned = trimmed.replace(/[\s()-]/g, '');
  if (!/^\+?[0-9]{6,}$/.test(cleaned)) return null;
  return `tel:${cleaned}`;
}

export function toSafeMailtoHref(raw?: string | null): string | null {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
  return `mailto:${trimmed}`;
}

export function buildGoogleMapsDirectionsUrl(locationText: string): string {
  const query =
    locationText.trim() ||
    'Arba Minch Debre Mehret Medhanealem Cathedral, Arba Minch, Ethiopia';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

interface ContactSocialSectionProps {
  variant?: 'full' | 'compact';
}

export function ContactSocialSection({
  variant = 'full',
}: ContactSocialSectionProps) {
  const { t } = useLanguage();
  const { siteIdentity } = useSiteIdentity();

  const telegramHref = toSafeHttpUrl(siteIdentity.telegramUrl);
  const facebookHref = toSafeHttpUrl(siteIdentity.facebookUrl);
  const youtubeHref = toSafeHttpUrl(siteIdentity.youtubeUrl);
  const phoneDisplay = siteIdentity.contactPhone?.trim() || '';
  const phoneHref = toSafeTelHref(phoneDisplay);
  const emailDisplay = siteIdentity.contactEmail?.trim() || '';
  const emailHref = toSafeMailtoHref(emailDisplay);

  const locationDisplay =
    t(siteIdentity.contactLocationEn, siteIdentity.contactLocationAm).trim() ||
    t(DEFAULT_CATHEDRAL_ADDRESS_EN, DEFAULT_CATHEDRAL_ADDRESS_AM);
  const mapsUrl = buildGoogleMapsDirectionsUrl(
    siteIdentity.contactLocationEn?.trim() || DEFAULT_CATHEDRAL_ADDRESS_EN,
  );

  const hasSocialLinks = Boolean(facebookHref || youtubeHref);
  const showUnconfigured = variant === 'full';

  const activeCardClass =
    'group flex flex-col justify-between rounded-2xl border border-[#E6DFD3] bg-white p-4 sm:p-5 shadow-sm hover:border-[#6B1D24]/40 dark:bg-[#1C1917] dark:border-[#2E2925] dark:hover:border-[#D4A017]/50 active:scale-[0.98] transition-all';
  const disabledCardClass =
    'flex flex-col justify-between rounded-2xl border border-[#E6DFD3]/70 bg-white/60 p-4 sm:p-5 opacity-70 dark:bg-[#1C1917]/60 dark:border-[#2E2925]/70';
  const iconBoxClass =
    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#6B1D24]/10 text-[#6B1D24] dark:bg-[#D4A017]/15 dark:text-[#F3C64F]';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {/* 1. Telegram Channel / Group */}
      {telegramHref ? (
        <a
          href={telegramHref}
          target="_blank"
          rel="noopener noreferrer"
          className={activeCardClass}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className={iconBoxClass}>
                <Send className="w-5 h-5" />
              </span>
              <ArrowUpRight className="w-4 h-4 text-[#5C5349] dark:text-[#9C9288] group-hover:text-[#6B1D24] dark:group-hover:text-[#F3C64F] transition-colors" />
            </div>
            <h3 className="mt-3 font-serif text-base font-bold text-burgundy-900 dark:text-[#F5F0E8]">
              {t('Telegram Channel', 'ቴሌግራም')}
            </h3>
            <p className="mt-1 text-xs text-ink-700 dark:text-[#B8AFA6]">
              {t(
                'Announcements, feast reminders & Mahbere updates',
                'የማኅበሩ ማስታወቂያዎች እና የበዓላት መልእክቶች',
              )}
            </p>
          </div>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#6B1D24] dark:text-[#F3C64F]">
            {t('Open Telegram', 'ቴሌግራም ክፈት')}
          </span>
        </a>
      ) : showUnconfigured ? (
        <div aria-disabled="true" className={disabledCardClass}>
          <div>
            <span className={iconBoxClass}>
              <Send className="w-5 h-5" />
            </span>
            <h3 className="mt-3 font-serif text-base font-bold text-burgundy-900 dark:text-[#F5F0E8]">
              {t('Telegram Channel', 'ቴሌግራም')}
            </h3>
            <p className="mt-1 text-xs text-ink-700 dark:text-[#B8AFA6]">
              {t(
                'Telegram channel link can be configured in Admin Site Settings.',
                'የቴሌግራም ሊንክ በቅርቡ ይታከላል።',
              )}
            </p>
          </div>
        </div>
      ) : null}

      {/* 2. Phone / Direct Call */}
      {phoneHref ? (
        <a href={phoneHref} className={activeCardClass}>
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className={iconBoxClass}>
                <Phone className="w-5 h-5" />
              </span>
              <ArrowUpRight className="w-4 h-4 text-[#5C5349] dark:text-[#9C9288] group-hover:text-[#6B1D24] dark:group-hover:text-[#F3C64F] transition-colors" />
            </div>
            <h3 className="mt-3 font-serif text-base font-bold text-burgundy-900 dark:text-[#F5F0E8]">
              {t('Direct Phone', 'ስልክ')}
            </h3>
            <p className="mt-1 text-sm font-semibold text-ink-800 dark:text-[#E5DED5]">
              {phoneDisplay}
            </p>
          </div>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#6B1D24] dark:text-[#F3C64F]">
            {t('Tap to call', 'ለመደወል ይንኩ')}
          </span>
        </a>
      ) : emailHref && variant === 'compact' ? (
        <a href={emailHref} className={activeCardClass}>
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className={iconBoxClass}>
                <Mail className="w-5 h-5" />
              </span>
              <ArrowUpRight className="w-4 h-4 text-[#5C5349] dark:text-[#9C9288] group-hover:text-[#6B1D24] dark:group-hover:text-[#F3C64F] transition-colors" />
            </div>
            <h3 className="mt-3 font-serif text-base font-bold text-burgundy-900 dark:text-[#F5F0E8]">
              {t('Email Office', 'ኢሜይል')}
            </h3>
            <p className="mt-1 text-xs font-medium text-ink-700 dark:text-[#B8AFA6] break-all">
              {emailDisplay}
            </p>
          </div>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#6B1D24] dark:text-[#F3C64F]">
            {t('Send email', 'መልእክት ላክ')}
          </span>
        </a>
      ) : showUnconfigured ? (
        <div aria-disabled="true" className={disabledCardClass}>
          <div>
            <span className={iconBoxClass}>
              <Phone className="w-5 h-5" />
            </span>
            <h3 className="mt-3 font-serif text-base font-bold text-burgundy-900 dark:text-[#F5F0E8]">
              {t('Direct Phone', 'ስልክ')}
            </h3>
            <p className="mt-1 text-xs text-ink-700 dark:text-[#B8AFA6]">
              {t(
                'Office phone number can be configured in Admin Site Settings.',
                'የቢሮ ስልክ ቁጥር በቅርቡ ይታከላል።',
              )}
            </p>
          </div>
        </div>
      ) : null}

      {/* 3. Facebook & YouTube */}
      {hasSocialLinks ? (
        <div className="flex flex-col justify-between rounded-2xl border border-[#E6DFD3] bg-white p-4 sm:p-5 shadow-sm hover:border-[#6B1D24]/40 dark:bg-[#1C1917] dark:border-[#2E2925] dark:hover:border-[#D4A017]/50 transition-all">
          <div>
            <span className={iconBoxClass}>
              <Share2 className="w-5 h-5" />
            </span>
            <h3 className="mt-3 font-serif text-base font-bold text-burgundy-900 dark:text-[#F5F0E8]">
              {t('Facebook & YouTube', 'ፌስቡክ እና ዩቲዩብ')}
            </h3>
            <p className="mt-1 text-xs text-ink-700 dark:text-[#B8AFA6]">
              {t(
                'Follow Cathedral hymns, sermons, and community updates',
                'መዝሙራትን፣ ስብከቶችን እና መንፈሳዊ ፕሮግራሞችን ይከታተሉ',
              )}
            </p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {facebookHref && (
              <a
                href={facebookHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] dark:border-[#2E2925] bg-[#FAF7F2] dark:bg-[#25211E] px-3 py-1.5 text-xs font-semibold text-[#6B1D24] dark:text-[#F3C64F] hover:border-[#6B1D24]/40 active:scale-95 transition-all"
              >
                <Globe className="w-4 h-4 shrink-0" />
                <span>Facebook</span>
              </a>
            )}
            {youtubeHref && (
              <a
                href={youtubeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E6DFD3] dark:border-[#2E2925] bg-[#FAF7F2] dark:bg-[#25211E] px-3 py-1.5 text-xs font-semibold text-[#6B1D24] dark:text-[#F3C64F] hover:border-[#6B1D24]/40 active:scale-95 transition-all"
              >
                <Video className="w-4 h-4 shrink-0" />
                <span>YouTube</span>
              </a>
            )}
          </div>
        </div>
      ) : showUnconfigured ? (
        <div aria-disabled="true" className={disabledCardClass}>
          <div>
            <span className={iconBoxClass}>
              <Share2 className="w-5 h-5" />
            </span>
            <h3 className="mt-3 font-serif text-base font-bold text-burgundy-900 dark:text-[#F5F0E8]">
              {t('Facebook & YouTube', 'ፌስቡክ እና ዩቲዩብ')}
            </h3>
            <p className="mt-1 text-xs text-ink-700 dark:text-[#B8AFA6]">
              {t(
                'Facebook & YouTube channels can be configured in Admin Site Settings.',
                'የፌስቡክ እና የዩቲዩብ ገጾች በቅርቡ ይታከላሉ።',
              )}
            </p>
          </div>
        </div>
      ) : null}

      {/* 4. Cathedral Location (Always Active Google Maps Directions Link) */}
      <a
        href={mapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={activeCardClass}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className={iconBoxClass}>
              <MapPin className="w-5 h-5" />
            </span>
            <ArrowUpRight className="w-4 h-4 text-[#5C5349] dark:text-[#9C9288] group-hover:text-[#6B1D24] dark:group-hover:text-[#F3C64F] transition-colors" />
          </div>
          <h3 className="mt-3 font-serif text-base font-bold text-burgundy-900 dark:text-[#F5F0E8]">
            {t('Cathedral Location', 'አድራሻ')}
          </h3>
          <p className="mt-1 text-xs text-ink-700 dark:text-[#B8AFA6] leading-relaxed">
            {locationDisplay}
          </p>
        </div>
        <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#6B1D24] dark:text-[#F3C64F]">
          {t('Open in Google Maps', 'በካርታ ይመልከቱ')}
        </span>
      </a>
    </div>
  );
}

import { Mail, MessageSquare, Phone } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useSiteIdentity } from '../../context/SiteIdentityContext';
import {
  ContactSocialSection,
  toSafeMailtoHref,
  toSafeTelHref,
} from '../../components/ContactSocialSection';

export function ContactPage() {
  const { t } = useLanguage();
  const { siteIdentity } = useSiteIdentity();

  const siteName = t(siteIdentity.siteNameEn, siteIdentity.siteNameAm);
  const emailHref = toSafeMailtoHref(siteIdentity.contactEmail);
  const phoneHref = toSafeTelHref(siteIdentity.contactPhone);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:py-12 sm:px-6 lg:px-8 space-y-8">
      <div>
        <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-sacredGold-600">
          <Mail className="w-4 h-4 shrink-0" />
          <span>{t('Connect With Us', 'ያግኙን እና ማኅበራዊ ገጾቻችን')}</span>
        </p>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-bold text-burgundy-900">
          {siteName
            ? t(`Contact ${siteName}`, `${siteName}ን ያግኙ`)
            : t('Contact & Social Media', 'ያግኙን እና ማኅበራዊ ገጾቻችን')}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-700 leading-relaxed">
          {t(
            'Reach the Mahbere directly via Telegram, phone, email, social media channels, or visit our Cathedral parish in Arba Minch.',
            'በቴሌግራም፣ በስልክ፣ በኢሜይል፣ በማኅበራዊ ገጾቻችን ወይም በአርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል በመገኘት ማኅበሩን ማግኘት ይችላሉ።',
          )}
        </p>
      </div>

      {/* Direct Contact & Social Media Cards */}
      <ContactSocialSection variant="full" />

      {/* Email & Deacon Fellowship Details */}
      <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-[#E6DFD3] bg-white p-5 sm:p-6 shadow-sm dark:bg-[#1C1917] dark:border-[#2E2925]">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6B1D24]/10 text-[#6B1D24] dark:bg-[#D4A017]/15 dark:text-[#F3C64F]">
            <Mail className="w-5 h-5" />
          </div>
          <h2 className="mt-3 font-serif text-xl font-bold text-burgundy-900">
            {t('Inquiries & Support', 'ጥያቄዎች እና ድጋፍ')}
          </h2>
          {emailHref && (
            <a
              href={emailHref}
              className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#6B1D24] dark:text-[#F3C64F] hover:underline break-all"
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span>{siteIdentity.contactEmail}</span>
            </a>
          )}
          {phoneHref && (
            <div>
              <a
                href={phoneHref}
                className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-ink-800 dark:text-[#E5DED5] hover:underline"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span>{siteIdentity.contactPhone}</span>
              </a>
            </div>
          )}
          <p className="mt-2 text-sm text-ink-700 leading-relaxed">
            {t(
              'For rural church support partnerships or spiritual inquiries, please reach out to our Mahbere office.',
              'የገጠር አብያተ ክርስቲያናትን ለመደገፍ ወይም መንፈሳዊ ጥያቄዎችን ለማቅረብ የማኅበሩን ጽሕፈት ቤት ያነጋግሩ።',
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6DFD3] bg-white p-5 sm:p-6 shadow-sm dark:bg-[#1C1917] dark:border-[#2E2925]">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6B1D24]/10 text-[#6B1D24] dark:bg-[#D4A017]/15 dark:text-[#F3C64F]">
            <MessageSquare className="w-5 h-5" />
          </div>
          <h2 className="mt-3 font-serif text-xl font-bold text-burgundy-900">
            {t('Deacon Fellowship', 'የዲያቆናት ኅብረት')}
          </h2>
          <p className="mt-2 text-sm text-ink-700 leading-relaxed">
            {t(
              'Young deacons interested in training or community service can connect through parish leadership.',
              'በዲያቆናት ሥልጠናና በቤተ ክርስቲያን አገልግሎት መሳተፍ የሚፈልጉ ወጣት ዲያቆናት በአጥቢያ አመራር በኩል መመዝገብ ይችላሉ።',
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

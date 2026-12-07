import { Mail, MapPin, MessageSquare, Phone } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useSiteIdentity } from '../../context/SiteIdentityContext';

export function ContactPage() {
  const { t } = useLanguage();
  const { siteIdentity } = useSiteIdentity();

  const location = t(
    siteIdentity.contactLocationEn,
    siteIdentity.contactLocationAm,
  );
  const siteName = t(siteIdentity.siteNameEn, siteIdentity.siteNameAm);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-bold uppercase tracking-widest text-sacredGold-600">
        {t('Connect With Us', 'ከማኅበሩ ጋር ይገናኙ')}
      </p>
      <h1 className="mt-2 font-serif text-4xl font-bold text-burgundy-900">
        {siteName
          ? t(`Contact ${siteName}`, `${siteName}ን ያግኙ`)
          : t('Contact Us', 'ያግኙን')}
      </h1>

      <div className="mt-8 grid gap-6 md:grid-cols-3">
        <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm">
          <MapPin className="h-6 w-6 text-burgundy-800" />
          <h2 className="mt-3 font-serif text-xl font-bold text-burgundy-900">
            {t('Location', 'አድራሻ')}
          </h2>
          <p className="mt-2 text-sm text-ink-700">
            {location ||
              t(
                'Ethiopian Orthodox Tewahedo Parish Fellowship',
                'የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ቤተ ክርስቲያን ማኅበር',
              )}
          </p>
        </div>

        <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm">
          <Mail className="h-6 w-6 text-burgundy-800" />
          <h2 className="mt-3 font-serif text-xl font-bold text-burgundy-900">
            {t('Inquiries & Support', 'ጥያቄዎች እና ድጋፍ')}
          </h2>
          {siteIdentity.contactEmail && (
            <p className="mt-2 text-sm font-semibold text-burgundy-900">
              {siteIdentity.contactEmail}
            </p>
          )}
          {siteIdentity.contactPhone && (
            <p className="mt-1 text-sm text-ink-800 inline-flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5" />
              <span>{siteIdentity.contactPhone}</span>
            </p>
          )}
          <p className="mt-2 text-sm text-ink-700">
            {t(
              'For rural church support partnerships or spiritual inquiries, please reach out to our Mahbere office.',
              'የገጠር አብያተ ክርስቲያናትን ለመደገፍ ወይም መንፈሳዊ ጥያቄዎችን ለማቅረብ የማኅበሩን ጽሕፈት ቤት ያነጋግሩ።',
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm">
          <MessageSquare className="h-6 w-6 text-burgundy-800" />
          <h2 className="mt-3 font-serif text-xl font-bold text-burgundy-900">
            {t('Deacon Fellowship', 'የዲያቆናት ኅብረት')}
          </h2>
          <p className="mt-2 text-sm text-ink-700">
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

import { useEffect, useState } from 'react';
import { Images } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { publicApi, type PublicContentItem } from '../../lib/api';

export function GalleryPage() {
  const { lang, t } = useLanguage();
  const [items, setItems] = useState<PublicContentItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    publicApi
      .getContent('GALLERY')
      .then((res) => setItems(res.items))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-sacredGold-600">
        <Images className="w-4 h-4 shrink-0" />
        <span>{t('Moments of Service', 'የአገልግሎት ትዝታዎች')}</span>
      </p>
      <h1 className="mt-2 font-serif text-4xl font-bold text-burgundy-900">
        {t('Gallery', 'የፎቶ ማኅደር')}
      </h1>

      <div className="mt-8">
        {loading ? (
          <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-8 text-sm text-ink-700">
            {t('Loading gallery...', 'ፎቶዎችን በመጫን ላይ...')}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-parchment-300 bg-parchment-50 p-8 text-sm text-ink-700">
            {t(
              'Published gallery images will appear here once added by administrators.',
              'በአስተዳዳሪዎች የታተሙ ፎቶዎች እዚህ ይታያሉ።',
            )}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <figure
                key={item.id}
                className="overflow-hidden rounded-2xl border border-parchment-300 bg-parchment-50 shadow-sm"
              >
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={lang === 'am' ? item.titleAm : item.titleEn}
                    className="h-56 w-full object-cover"
                  />
                ) : (
                  <div className="h-56 w-full bg-parchment-200 flex items-center justify-center text-burgundy-800">
                    <img
                      src="/icons/mahbere-logo.png"
                      alt={lang === 'am' ? item.titleAm : item.titleEn}
                      className="h-24 w-24 rounded-full object-cover border border-[#B8860B] bg-white shadow-sm"
                    />
                  </div>
                )}
                <figcaption className="p-4">
                  <p className="font-semibold text-burgundy-900">
                    {lang === 'am' ? item.titleAm : item.titleEn}
                  </p>
                  {(item.summaryEn || item.summaryAm) && (
                    <p className="mt-1 text-xs text-ink-700">
                      {lang === 'am' ? item.summaryAm : item.summaryEn}
                    </p>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

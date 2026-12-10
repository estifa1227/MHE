import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { publicApi, type PublicContentItem } from '../../lib/api';

export function ActivitiesPage() {
  const { lang, t } = useLanguage();
  const [items, setItems] = useState<PublicContentItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    publicApi
      .getContent('ACTIVITY')
      .then((res) => setItems(res.items))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-sacredGold-600">
        <Sparkles className="w-4 h-4 shrink-0" />
        <span>{t('Ministry in Action', 'የአገልግሎት ፍሬዎች')}</span>
      </p>
      <h1 className="mt-2 font-serif text-4xl font-bold text-burgundy-900">
        {t('Activities & Achievements', 'ተግባራት እና ስኬቶች')}
      </h1>

      <div className="mt-8">
        {loading ? (
          <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-8 text-sm text-ink-700">
            {t('Loading activities...', 'ተግባራትን በመጫን ላይ...')}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-parchment-300 bg-parchment-50 p-8 text-sm text-ink-700">
            {t(
              'Published rural church outreach, deacon training, and community achievements will appear here.',
              'የገጠር አብያተ ክርስቲያናት ድጋፍና የዲያቆናት ሥልጠና ተግባራት ሲታተሙ እዚህ ይቀርባሉ።',
            )}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {items.map((item) => (
              <article
                key={item.id}
                className="overflow-hidden rounded-2xl border border-parchment-300 bg-parchment-50 shadow-sm"
              >
                {item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt={lang === 'am' ? item.titleAm : item.titleEn}
                    className="h-52 w-full object-cover"
                  />
                )}
                <div className="p-6">
                  <h2 className="font-serif text-2xl font-bold text-burgundy-900">
                    {lang === 'am' ? item.titleAm : item.titleEn}
                  </h2>
                  <p className="mt-3 text-sm text-ink-700 leading-relaxed whitespace-pre-line">
                    {lang === 'am' ? item.bodyAm : item.bodyEn}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

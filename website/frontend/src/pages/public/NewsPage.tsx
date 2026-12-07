import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar } from 'lucide-react';
import { formatIsoToEthiopian } from '@mahbere/shared';
import { useLanguage } from '../../i18n/LanguageContext';
import { publicApi, type PublicContentItem } from '../../lib/api';

export function NewsPage() {
  const { slug } = useParams<{ slug?: string }>();
  const { lang, t } = useLanguage();
  const [items, setItems] = useState<PublicContentItem[]>([]);
  const [selected, setSelected] = useState<PublicContentItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    if (slug) {
      publicApi
        .getContentBySlug(slug)
        .then((res) => setSelected(res.item))
        .catch(() => setSelected(null))
        .finally(() => setLoading(false));
    } else {
      setSelected(null);
      publicApi
        .getContent('NEWS')
        .then((res) => setItems(res.items))
        .catch(() => setItems([]))
        .finally(() => setLoading(false));
    }
  }, [slug]);

  if (slug) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <Link
          to="/news"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-burgundy-800 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t('Back to News', 'ወደ ዜናዎች ተመለስ')}</span>
        </Link>

        {loading ? (
          <div className="mt-6 rounded-2xl border border-parchment-300 bg-parchment-50 p-8 text-sm text-ink-700">
            {t('Loading article...', 'በመጫን ላይ...')}
          </div>
        ) : !selected ? (
          <div className="mt-6 rounded-2xl border border-parchment-300 bg-parchment-50 p-8 text-sm text-ink-700">
            {t('Announcement not found.', 'ማስታወቂያው አልተገኘም።')}
          </div>
        ) : (
          <article className="mt-6 rounded-2xl border border-parchment-300 bg-parchment-50 p-8 shadow-sm">
            {selected.publishedAt && (
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-olive-800">
                <Calendar className="h-3.5 w-3.5" />
                <span>{formatIsoToEthiopian(selected.publishedAt, lang)}</span>
              </p>
            )}
            <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-bold text-burgundy-900">
              {lang === 'am' ? selected.titleAm : selected.titleEn}
            </h1>
            {selected.imageUrl && (
              <img
                src={selected.imageUrl}
                alt={lang === 'am' ? selected.titleAm : selected.titleEn}
                className="mt-6 max-h-96 w-full rounded-xl object-cover"
              />
            )}
            <div className="mt-6 text-ink-800 leading-relaxed whitespace-pre-line">
              {lang === 'am' ? selected.bodyAm : selected.bodyEn}
            </div>
          </article>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-bold uppercase tracking-widest text-sacredGold-600">
        {t('Public Updates', 'ይፋዊ መረጃዎች')}
      </p>
      <h1 className="mt-2 font-serif text-4xl font-bold text-burgundy-900">
        {t('News & Announcements', 'ዜና እና ማስታወቂያዎች')}
      </h1>

      <div className="mt-8 space-y-5">
        {loading ? (
          <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-8 text-sm text-ink-700">
            {t('Loading announcements...', 'ማስታወቂያዎችን በመጫን ላይ...')}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-parchment-300 bg-parchment-50 p-8 text-sm text-ink-700">
            {t(
              'No public announcements have been published yet.',
              'እስካሁን የታተመ ይፋዊ ማስታወቂያ የለም።',
            )}
          </div>
        ) : (
          items.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm hover:border-sacredGold-500/60 transition-colors"
            >
              {item.publishedAt && (
                <p className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-olive-800">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>{formatIsoToEthiopian(item.publishedAt, lang)}</span>
                </p>
              )}
              <Link
                to={`/news/${item.slug}`}
                className="block font-serif text-2xl font-bold text-burgundy-900 hover:underline"
              >
                {lang === 'am' ? item.titleAm : item.titleEn}
              </Link>
              <p className="mt-2 text-sm text-ink-700">
                {lang === 'am'
                  ? item.summaryAm ?? item.bodyAm.slice(0, 220)
                  : item.summaryEn ?? item.bodyEn.slice(0, 220)}
              </p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}

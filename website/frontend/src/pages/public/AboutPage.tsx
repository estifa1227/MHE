import { useEffect, useState } from 'react';
import { Church } from 'lucide-react';
import { MAHBERE_BRANDING } from '@mahbere/shared';
import { useLanguage } from '../../i18n/LanguageContext';
import { publicApi, type PublicContentItem } from '../../lib/api';

export function AboutPage() {
  const { lang, t } = useLanguage();
  const [items, setItems] = useState<PublicContentItem[]>([]);

  useEffect(() => {
    publicApi
      .getContent('ABOUT')
      .then((res) => setItems(res.items))
      .catch(() => setItems([]));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-sacredGold-600">
        <Church className="w-4 h-4 shrink-0" />
        <span>{t('Our Heritage & Identity', 'ታሪካችን እና ማንነታችን')}</span>
      </p>
      <h1 className="mt-2 font-serif text-4xl font-bold text-burgundy-900">
        {t(`About ${MAHBERE_BRANDING.shortNameEn}`, `ስለ ${MAHBERE_BRANDING.fullNameAm}`)}
      </h1>

      <div className="mt-8 space-y-6">
        {items.length > 0 ? (
          items.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-parchment-300 bg-parchment-50 p-8 shadow-sm"
            >
              <h2 className="font-serif text-2xl font-bold text-burgundy-900">
                {lang === 'am' ? item.titleAm : item.titleEn}
              </h2>
              <p className="mt-4 text-ink-800 leading-relaxed whitespace-pre-line">
                {lang === 'am' ? item.bodyAm : item.bodyEn}
              </p>
            </article>
          ))
        ) : (
          <article className="rounded-2xl border border-parchment-300 bg-parchment-50 p-8 shadow-sm space-y-4">
            <h2 className="font-serif text-2xl font-bold text-burgundy-900">
              {t(
                'Public Recognition. Spiritual Fellowship. Faithful Service.',
                'ይፋዊ እውቅና • መንፈሳዊ አንድነት • ታማኝ አገልግሎት',
              )}
            </h2>
            <p className="text-ink-800 leading-relaxed">
              {t(
                `${MAHBERE_BRANDING.fullNameEn} is an Ethiopian Orthodox Tewahedo organization primarily serving deacons. Inspired by Liqe Deacons Saint Stephen, the Mahbere fosters spiritual formation, liturgical readiness, rural parish assistance, and cultural learning.`,
                `${MAHBERE_BRANDING.fullNameAm} በዋናነት ዲያቆናትን የሚያገለግል የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ማኅበር ነው። በሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ መንፈሳዊ ፈለግ በመመራት የዲያቆናትን ሥልጠና፣ የተዘጉ የገጠር አብያተ ክርስቲያናትን ድጋፍ እና መንፈሳዊ-ባህላዊ ትምህርትን ያስተባብራል።`,
              )}
            </p>
          </article>
        )}
      </div>
    </div>
  );
}

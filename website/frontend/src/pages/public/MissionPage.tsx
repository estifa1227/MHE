import { useEffect, useState } from 'react';
import { BookOpen, CalendarHeart, Church, Sparkles } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { publicApi, type PublicContentItem } from '../../lib/api';
import { mergeMissionsWithFallback } from '../../lib/missions';

const ICONS = [Church, BookOpen, CalendarHeart, Sparkles];

export function MissionPage() {
  const { lang, t } = useLanguage();
  const [apiMissions, setApiMissions] = useState<PublicContentItem[]>([]);

  useEffect(() => {
    publicApi
      .getContent('MISSION')
      .then((res) => setApiMissions(res.items))
      .catch(() => setApiMissions([]));
  }, []);

  const missions = mergeMissionsWithFallback(apiMissions);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-bold uppercase tracking-widest text-sacredGold-600">
        {t('Mission Charter', 'የማኅበሩ ዓላማና ተልዕኮ')}
      </p>
      <h1 className="mt-2 font-serif text-4xl font-bold text-burgundy-900">
        {t('Mission & Core Objectives', 'ዓላማ እና ዋና ዋና ተልዕኮዎች')}
      </h1>
      <p className="mt-3 max-w-3xl text-ink-700">
        {t(
          'Our four foundational mission pillars are outlined below.',
          'የማኅበራችን አራት መሠረታዊ ዓላማዎችና ተልዕኮዎች ከዚህ በታች ቀርበዋል።',
        )}
      </p>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {missions.map((m, idx) => {
          const Icon = ICONS[idx % ICONS.length] ?? Church;
          return (
            <article
              key={m.slug}
              className="rounded-2xl border border-parchment-300 bg-parchment-50 p-7 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-burgundy-800 text-sacredGold-400">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-sacredGold-600">
                  0{idx + 1}
                </span>
              </div>

              <h2 className="mt-4 font-serif text-2xl font-bold text-burgundy-900">
                {lang === 'am' ? m.titleAm : m.titleEn}
              </h2>

              <p className="mt-4 text-sm text-ink-800 leading-relaxed">
                {lang === 'am' ? m.bodyAm : m.bodyEn}
              </p>
            </article>
          );
        })}
      </div>
    </div>
  );
}

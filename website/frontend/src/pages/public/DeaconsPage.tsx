import { useEffect, useState } from 'react';
import { Award, Search } from 'lucide-react';
import {
  MAHBERE_BRANDING,
  formatDeaconName,
  stripDeaconTitlePrefix,
} from '@mahbere/shared';
import { useLanguage } from '../../i18n/LanguageContext';
import { publicApi, type PublicDeaconProfile } from '../../lib/api';

export function DeaconsPage() {
  const { lang, t } = useLanguage();
  const [deacons, setDeacons] = useState<PublicDeaconProfile[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    publicApi
      .getDeacons()
      .then((res) => setDeacons(res.deacons))
      .catch(() => setDeacons([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = deacons.filter((d) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      d.fullName.toLowerCase().includes(q) ||
      (d.fullNameAm?.toLowerCase().includes(q) ?? false) ||
      (d.publicTitle?.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-sacredGold-600">
            {t('Public Recognition Directory', 'የአገልግሎት እውቅና ማውጫ')}
          </p>
          <h1 className="mt-2 font-serif text-4xl font-bold text-burgundy-900">
            {t('Our Deacons', 'ዲያቆናቶቻችን')}
          </h1>
          <p className="mt-2 text-sm text-ink-700 max-w-2xl">
            {t(
              `Recognizing approved deacons serving in ${MAHBERE_BRANDING.fullNameEn}. Private contact and scheduling details are never published publicly.`,
              `በ${MAHBERE_BRANDING.fullNameAm} በታማኝነት የሚያገለግሉ የጸደቁ ዲያቆናት። የግል ስልክ፣ ኢሜይል እና የውስጥ መርሐ ግብሮች ለሕዝብ አይገለጹም።`,
            )}
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-ink-700 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('Search deacons...', 'ዲያቆን ይፈልጉ...')}
            className="w-full rounded-xl border border-parchment-300 bg-parchment-50 pl-9 pr-4 py-2 text-sm focus:border-burgundy-800 focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-8">
        {loading ? (
          <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-8 text-sm text-ink-700">
            {t('Loading deacon directory...', 'የዲያቆናት ዝርዝር በመጫን ላይ...')}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-parchment-300 bg-parchment-50 p-8 text-sm text-ink-700">
            {t(
              'No public deacon profiles match your view right now.',
              'በአሁኑ ጊዜ ለሕዝብ የታተመ የዲያቆን መገለጫ የለም።',
            )}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((deacon) => (
              <article
                key={deacon.id}
                className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-4">
                    {(() => {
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
                        <>
                          {deacon.avatarUrl ? (
                            <img
                              src={deacon.avatarUrl}
                              alt={displayName}
                              className="h-14 w-14 rounded-full object-cover border border-sacredGold-500/40"
                            />
                          ) : (
                            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-burgundy-800 text-sacredGold-400 font-serif text-xl font-bold shrink-0">
                              {initial}
                            </div>
                          )}
                          <div>
                            <h2 className="font-serif text-xl font-bold text-burgundy-900">
                              {displayName}
                            </h2>
                            {(deacon.publicTitle || deacon.publicTitleAm) && (
                              <p className="text-xs font-semibold text-olive-800">
                                {lang === 'am' && deacon.publicTitleAm
                                  ? deacon.publicTitleAm
                                  : deacon.publicTitle}
                              </p>
                            )}
                            {deacon.serviceStartYear && (
                              <p className="text-xs text-ink-700 mt-0.5">
                                {t(
                                  `Serving since ${deacon.serviceStartYear}`,
                                  `ከ${deacon.serviceStartYear} ጀምሮ በአገልግሎት`,
                                )}
                              </p>
                            )}
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  {(deacon.publicBio || deacon.publicBioAm) && (
                    <p className="mt-4 text-sm text-ink-700 leading-relaxed">
                      {lang === 'am' && deacon.publicBioAm
                        ? deacon.publicBioAm
                        : deacon.publicBio}
                    </p>
                  )}
                </div>

                {(deacon.publicAchievements || deacon.publicAchievementsAm) && (
                  <div className="mt-4 border-t border-parchment-200 pt-3 flex items-start gap-2 text-xs text-olive-800">
                    <Award className="h-4 w-4 shrink-0 text-sacredGold-600 mt-0.5" />
                    <span>
                      {lang === 'am' && deacon.publicAchievementsAm
                        ? deacon.publicAchievementsAm
                        : deacon.publicAchievements}
                    </span>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

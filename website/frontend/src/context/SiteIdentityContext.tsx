import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { MAHBERE_BRANDING, type SiteIdentityConfig } from '@mahbere/shared';
import { publicApi } from '../lib/api';
import { useLanguage } from '../i18n/LanguageContext';

export const DEFAULT_SITE_IDENTITY: SiteIdentityConfig = {
  siteNameEn: MAHBERE_BRANDING.fullNameEn,
  siteNameAm: MAHBERE_BRANDING.fullNameAm,
  subtitleEn: 'Ethiopian Orthodox Tewahedo Deacons Fellowship',
  subtitleAm: 'የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ዲያቆናት ማኅበር',
  heroBadgeEn: 'Ethiopian Orthodox Tewahedo Deacons Organization',
  heroBadgeAm: 'የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ዲያቆናት ማኅበር',
  heroTitleEn: MAHBERE_BRANDING.fullNameEn,
  heroTitleAm: MAHBERE_BRANDING.fullNameAm,
  heroSubtitleEn:
    'Serving the Church through deacon formation, supporting closed rural parishes, preserving sacred heritage, and honoring the spiritual legacy of Liqe Deacons Saint Stephen.',
  heroSubtitleAm:
    'ወጣት ዲያቆናትን በማሠልጠን፣ የተዘጉ የገጠር አብያተ ክርስቲያናትን በመደገፍ፣ መንፈሳዊ ቅርስን በመጠበቅ እና የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስን ፈለግ በመከተል ቤተ ክርስቲያንን እናገለግላለን።',
  emblemTitleAm: 'ሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ',
  emblemTitleEn: 'Liqe Deacons Saint Stephen',
  emblemQuoteEn:
    '“Full of faith and power, doing great wonders and service among the people.”',
  emblemQuoteAm:
    '«በእምነትና በመንፈስ ቅዱስ ጸጋ ተሞልቶ በሕዝብ መካከል ታላቅ አገልግሎትን ይፈጽም ነበር።»',
  contactLocationEn:
    'Arba Minch, Ethiopia (De/Me/Medhanealem Cathedral)',
  contactLocationAm: 'አርባምንጭ፣ ኢትዮጵያ (ደ/መ/መድኃኔዓለም ካቴድራል)',
  contactEmail: '',
  contactPhone: '',
  telegramUrl: '',
  facebookUrl: '',
  youtubeUrl: '',
  footerTaglineEn:
    'Upholding the spiritual legacy of Liqe Deacons Saint Stephen through liturgical service, deacon formation, and support for rural churches.',
  footerTaglineAm:
    'የሊቀ ዲያቆናት ቅዱስ እስጢፋኖስን መንፈሳዊ ቅርስ በቅዳሴ አገልግሎት፣ በዲያቆናት ሥልጠና እና የገጠር አብያተ ክርስቲያናትን በመደገፍ እንጠብቃለን።',
};

interface SiteIdentityContextValue {
  siteIdentity: SiteIdentityConfig;
  refreshSiteIdentity: () => Promise<void>;
}

const SiteIdentityContext = createContext<SiteIdentityContextValue | undefined>(
  undefined,
);

function normalizeLegacyBranding(
  config: SiteIdentityConfig,
): SiteIdentityConfig {
  const legacyAm = new Set(['የደ/መ/መ/ቅ/እስጢፋኖስ ማኅበር', 'ቅዱስ እስጢፋኖስ ማኅበር']);
  const legacyEn = new Set([
    'Saint Stephen Mahbere',
    'Arba Minch Debre Mehret Medhanealem Cathedral Mahbere Estifanos',
  ]);
  return {
    ...config,
    siteNameAm: legacyAm.has(config.siteNameAm?.trim() ?? '')
      ? MAHBERE_BRANDING.fullNameAm
      : config.siteNameAm,
    siteNameEn: legacyEn.has(config.siteNameEn?.trim() ?? '')
      ? MAHBERE_BRANDING.fullNameEn
      : config.siteNameEn,
    heroTitleAm: legacyAm.has(config.heroTitleAm?.trim() ?? '')
      ? MAHBERE_BRANDING.fullNameAm
      : config.heroTitleAm,
    heroTitleEn: legacyEn.has(config.heroTitleEn?.trim() ?? '')
      ? MAHBERE_BRANDING.fullNameEn
      : config.heroTitleEn,
  };
}

export function SiteIdentityProvider({ children }: { children: ReactNode }) {
  const { lang } = useLanguage();
  const [siteIdentity, setSiteIdentity] = useState<SiteIdentityConfig>(
    DEFAULT_SITE_IDENTITY,
  );

  const refreshSiteIdentity = useCallback(async () => {
    try {
      const res = await publicApi.getSiteConfig();
      if (res?.siteIdentity && typeof res.siteIdentity === 'object') {
        const merged = normalizeLegacyBranding({
          ...DEFAULT_SITE_IDENTITY,
          ...res.siteIdentity,
        });
        setSiteIdentity(merged);
      }
    } catch {
      // Keep current config if API unavailable
    }
  }, []);

  useEffect(() => {
    void refreshSiteIdentity();
  }, [refreshSiteIdentity]);

  useEffect(() => {
    document.title =
      lang === 'am'
        ? siteIdentity.siteNameAm?.trim() || MAHBERE_BRANDING.fullNameAm
        : siteIdentity.siteNameEn?.trim() || MAHBERE_BRANDING.fullNameEn;
  }, [lang, siteIdentity.siteNameAm, siteIdentity.siteNameEn]);

  return (
    <SiteIdentityContext.Provider
      value={{ siteIdentity, refreshSiteIdentity }}
    >
      {children}
    </SiteIdentityContext.Provider>
  );
}

export function useSiteIdentity(): SiteIdentityContextValue {
  const ctx = useContext(SiteIdentityContext);
  if (!ctx) {
    throw new Error(
      'useSiteIdentity must be used within a SiteIdentityProvider',
    );
  }
  return ctx;
}

import { useEffect, useState } from 'react';
import { Globe } from 'lucide-react';
import type { SiteIdentityConfig } from '@mahbere/shared';
import {
  DEFAULT_SITE_IDENTITY,
  useSiteIdentity,
} from '../../context/SiteIdentityContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { adminApi, ApiClientError } from '../../lib/api';

const FIELD_LABELS: Array<{
  key: keyof SiteIdentityConfig;
  labelEn: string;
  labelAm: string;
  multiline?: boolean;
  inputType?: 'text' | 'email' | 'tel' | 'url';
  placeholder?: string;
}> = [
  { key: 'siteNameEn', labelEn: 'Website Name (English — Header & Footer)', labelAm: 'የድረ-ገጹ ስም (በእንግሊዝኛ — ራስጌ እና ግርጌ)' },
  { key: 'siteNameAm', labelEn: 'Website Name (Amharic — Header & Footer)', labelAm: 'የድረ-ገጹ ስም (በአማርኛ — ራስጌ እና ግርጌ)' },
  { key: 'subtitleEn', labelEn: 'Header Subtitle (English)', labelAm: 'የራስጌ ንዑስ ርዕስ (በእንግሊዝኛ)' },
  { key: 'subtitleAm', labelEn: 'Header Subtitle (Amharic)', labelAm: 'የራስጌ ንዑስ ርዕስ (በአማርኛ)' },
  { key: 'heroBadgeEn', labelEn: 'Home Hero Badge (English)', labelAm: 'የፊት ገጽ መለያ ባጅ (በእንግሊዝኛ)' },
  { key: 'heroBadgeAm', labelEn: 'Home Hero Badge (Amharic)', labelAm: 'የፊት ገጽ መለያ ባጅ (በአማርኛ)' },
  { key: 'heroTitleEn', labelEn: 'Home Hero Main Title (English)', labelAm: 'የፊት ገጽ ዋና ርዕስ (በእንግሊዝኛ)' },
  { key: 'heroTitleAm', labelEn: 'Home Hero Main Title (Amharic)', labelAm: 'የፊት ገጽ ዋና ርዕስ (በአማርኛ)' },
  { key: 'heroSubtitleEn', labelEn: 'Home Hero Description (English)', labelAm: 'የፊት ገጽ መግለጫ (በእንግሊዝኛ)', multiline: true },
  { key: 'heroSubtitleAm', labelEn: 'Home Hero Description (Amharic)', labelAm: 'የፊት ገጽ መግለጫ (በአማርኛ)', multiline: true },
  { key: 'emblemTitleAm', labelEn: 'Home Emblem Card Title (Amharic)', labelAm: 'የአርማ ካርድ ርዕስ (በአማርኛ)' },
  { key: 'emblemTitleEn', labelEn: 'Home Emblem Card Title (English)', labelAm: 'የአርማ ካርድ ርዕስ (በእንግሊዝኛ)' },
  { key: 'emblemQuoteEn', labelEn: 'Home Emblem Quote (English)', labelAm: 'የአርማ ካርድ ጥቅስ (በእንግሊዝኛ)', multiline: true },
  { key: 'emblemQuoteAm', labelEn: 'Home Emblem Quote (Amharic)', labelAm: 'የአርማ ካርድ ጥቅስ (በአማርኛ)', multiline: true },
  { key: 'contactLocationEn', labelEn: 'Contact Location (English)', labelAm: 'አድራሻ (በእንግሊዝኛ)' },
  { key: 'contactLocationAm', labelEn: 'Contact Location (Amharic)', labelAm: 'አድራሻ (በአማርኛ)' },
  { key: 'contactEmail', labelEn: 'Public Contact Email', labelAm: 'የሕዝብ መገኛ ኢሜይል', inputType: 'email', placeholder: 'info@example.org' },
  { key: 'contactPhone', labelEn: 'Public Contact Phone', labelAm: 'የሕዝብ መገኛ ስልክ ቁጥር', inputType: 'tel', placeholder: '+251 9...' },
  { key: 'telegramUrl', labelEn: 'Telegram Channel / Group URL', labelAm: 'የቴሌግራም ቻናል / ግሩፕ ሊንክ', inputType: 'url', placeholder: 'https://t.me/your_channel' },
  { key: 'facebookUrl', labelEn: 'Facebook Page URL', labelAm: 'የፌስቡክ ገጽ ሊንክ', inputType: 'url', placeholder: 'https://facebook.com/your_page' },
  { key: 'youtubeUrl', labelEn: 'YouTube Channel URL', labelAm: 'የዩቲዩብ ቻናል ሊንክ', inputType: 'url', placeholder: 'https://youtube.com/@your_channel' },
  { key: 'footerTaglineEn', labelEn: 'Footer Tagline (English)', labelAm: 'የግርጌ መልእክት (በእንግሊዝኛ)', multiline: true },
  { key: 'footerTaglineAm', labelEn: 'Footer Tagline (Amharic)', labelAm: 'የግርጌ መልእክት (በአማርኛ)', multiline: true },
];

export function AdminSiteIdentityPage() {
  const { siteIdentity, refreshSiteIdentity } = useSiteIdentity();
  const { lang, t } = useLanguage();
  const [form, setForm] = useState<SiteIdentityConfig>(siteIdentity);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm(siteIdentity);
  }, [siteIdentity]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await adminApi.updateSiteIdentity(form);
      await refreshSiteIdentity();
      setMessage(
        t(
          'Website name, home hero, and branding saved.',
          'የድረ-ገጹ ስም፣ የፊት ገጽ ጽሑፍ እና መለያ ተቀምጧል።',
        ),
      );
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Save failed.', 'ማስቀመጥ አልተሳካም።'),
      );
    }
  };

  const handleClearAll = async () => {
    if (
      !window.confirm(
        t(
          'Clear/delete all website branding text (including the website name on the Home page & header)?',
          'ሁሉንም የድረ-ገጽ መለያ ጽሑፎች (የመነሻ ገጹን እና የራስጌውን ስም ጨምሮ) ማጥፋት ይፈልጋሉ?',
        ),
      )
    ) {
      return;
    }
    setMessage(null);
    setError(null);
    try {
      const res = await adminApi.clearSiteIdentity();
      setForm(res.siteIdentity);
      await refreshSiteIdentity();
      setMessage(t('All website branding fields cleared.', 'ሁሉም የድረ-ገጽ መለያ ጽሑፎች ጠፍተዋል።'));
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Clear failed.', 'ማጥፋት አልተሳካም።'),
      );
    }
  };

  const handleRestoreDefaults = async () => {
    setMessage(null);
    setError(null);
    try {
      await adminApi.updateSiteIdentity(DEFAULT_SITE_IDENTITY);
      setForm(DEFAULT_SITE_IDENTITY);
      await refreshSiteIdentity();
      setMessage(
        t(
          'Restored default Mahbere Estifanos branding.',
          'ነባሪው የማኅበረ እስጢፋኖስ መለያ ተመልሷል።',
        ),
      );
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Restore failed.', 'መመለስ አልተሳካም።'),
      );
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-burgundy-900 to-burgundy-950 p-5 text-parchment-50 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sacredGold-400">
            <Globe className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-serif text-xl sm:text-3xl font-bold">
              {t('Website Name, Home Page & Branding', 'የድረ-ገጽ ስም፣ የፊት ገጽ እና መለያ')}
            </h1>
            <p className="text-xs text-parchment-200/85 mt-0.5">
              {t(
                'Edit or clear any public website name, home hero heading, or contact field.',
                'የድረ-ገጹን ስም፣ የመግቢያ ጽሑፎችን እና የመገኛ አድራሻዎችን ያስተካክሉ።',
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleRestoreDefaults()}
            className="min-h-[42px] rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-parchment-50 hover:bg-white/20"
          >
            {t('Restore Defaults', 'ነባሪውን መልስ')}
          </button>
          <button
            type="button"
            onClick={() => void handleClearAll()}
            className="min-h-[42px] rounded-xl bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800"
          >
            {t('Clear All Text', 'ሁሉንም አጥፋ')}
          </button>
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-olive-700/40 bg-olive-800/10 px-4 py-2.5 text-xs font-semibold text-olive-900">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELD_LABELS.map((field) => (
            <div key={field.key} className={field.multiline ? 'sm:col-span-2' : ''}>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-ink-800">
                  {lang === 'am' ? field.labelAm : field.labelEn}
                </label>
                {form[field.key] && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, [field.key]: '' })}
                    className="text-[11px] font-semibold text-red-700 hover:underline"
                  >
                    {t('Clear', 'አጥፋ')}
                  </button>
                )}
              </div>
              {field.multiline ? (
                <textarea
                  rows={2}
                  value={form[field.key] ?? ''}
                  onChange={(e) =>
                    setForm({ ...form, [field.key]: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
              ) : (
                <input
                  type={field.inputType ?? 'text'}
                  placeholder={field.placeholder}
                  value={form[field.key] ?? ''}
                  onChange={(e) =>
                    setForm({ ...form, [field.key]: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
              )}
            </div>
          ))}
        </div>

        <button
          type="submit"
          className="rounded-xl bg-burgundy-800 px-6 py-2.5 text-sm font-semibold text-parchment-50 hover:bg-burgundy-900"
        >
          {t('Save Website Name & Branding', 'የድረ-ገጹን ስም እና መለያ አስቀምጥ')}
        </button>
      </form>
    </div>
  );
}

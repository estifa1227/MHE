import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import {
  ethiopianPartsToIso,
  formatIsoToEthiopian,
  getCurrentEthiopianDateInAddisAbaba,
  isoStringToEthiopianDate,
  type ContentCategory,
} from '@mahbere/shared';
import { useLanguage } from '../../i18n/LanguageContext';
import { EthiopianDatePicker } from '../../components/EthiopianDatePicker';
import {
  adminApi,
  announcementsApi,
  ApiClientError,
  type PrivateAnnouncementDto,
  type PublicContentItem,
} from '../../lib/api';

export function AdminContentPage() {
  const { lang, t } = useLanguage();

  const categoryLabel = (cat: ContentCategory) => {
    switch (cat) {
      case 'NEWS':
        return t('News', 'ዜና');
      case 'ACTIVITY':
        return t('Activity', 'አገልግሎት');
      case 'GALLERY':
        return t('Gallery', 'ምስሎች');
      case 'ABOUT':
        return t('About', 'ስለ ማኅበሩ');
      case 'MISSION':
        return t('Mission', 'ተልዕኮ');
    }
  };
  const [items, setItems] = useState<PublicContentItem[]>([]);
  const [announcements, setAnnouncements] = useState<PrivateAnnouncementDto[]>(
    [],
  );

  const [editingPublicId, setEditingPublicId] = useState<string | null>(null);
  const [category, setCategory] = useState<ContentCategory>('NEWS');
  const [slug, setSlug] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [titleAm, setTitleAm] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [bodyAm, setBodyAm] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [publishEthDate, setPublishEthDate] = useState(() => {
    const today = getCurrentEthiopianDateInAddisAbaba();
    return { year: today.year, month: today.month, day: today.day };
  });

  const [editingPrivateId, setEditingPrivateId] = useState<string | null>(null);
  const [privTitleEn, setPrivTitleEn] = useState('');
  const [privTitleAm, setPrivTitleAm] = useState('');
  const [privBodyEn, setPrivBodyEn] = useState('');
  const [privBodyAm, setPrivBodyAm] = useState('');

  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const [cRes, aRes] = await Promise.all([
      adminApi.getAllContent(),
      announcementsApi.list(),
    ]);
    setItems(cRes.items);
    setAnnouncements(aRes.announcements);
  };

  useEffect(() => {
    void load();
  }, []);

  const resetPublicForm = () => {
    setEditingPublicId(null);
    setCategory('NEWS');
    setSlug('');
    setTitleEn('');
    setTitleAm('');
    setBodyEn('');
    setBodyAm('');
    setImageUrl('');
    setIsPublished(true);
    const today = getCurrentEthiopianDateInAddisAbaba();
    setPublishEthDate({ year: today.year, month: today.month, day: today.day });
  };

  const handleSavePublic = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const publishedAt = isPublished
        ? ethiopianPartsToIso(
            publishEthDate.year,
            publishEthDate.month,
            publishEthDate.day,
          ).isoTimestamp
        : null;
      const payload = {
        category,
        slug,
        titleEn,
        titleAm,
        bodyEn,
        bodyAm,
        imageUrl: imageUrl.trim() || null,
        isPublished,
        publishedAt,
        sortOrder: 0,
      };
      if (editingPublicId) {
        await adminApi.updateContent(editingPublicId, payload);
      } else {
        await adminApi.createContent(payload);
      }
      resetPublicForm();
      await load();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Save failed.', 'ማስቀመጥ አልተሳካም።'),
      );
    }
  };

  const startEditPublic = (item: PublicContentItem) => {
    setEditingPublicId(item.id);
    setCategory(item.category);
    setSlug(item.slug);
    setTitleEn(item.titleEn);
    setTitleAm(item.titleAm);
    setBodyEn(item.bodyEn);
    setBodyAm(item.bodyAm);
    setImageUrl(item.imageUrl ?? '');
    setIsPublished(Boolean(item.isPublished));
    const parsedEc = item.publishedAt
      ? isoStringToEthiopianDate(item.publishedAt)
      : null;
    const fallbackEc = getCurrentEthiopianDateInAddisAbaba();
    setPublishEthDate(
      parsedEc ?? {
        year: fallbackEc.year,
        month: fallbackEc.month,
        day: fallbackEc.day,
      },
    );
  };

  const resetPrivateForm = () => {
    setEditingPrivateId(null);
    setPrivTitleEn('');
    setPrivTitleAm('');
    setPrivBodyEn('');
    setPrivBodyAm('');
  };

  const handleSavePrivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const payload = {
        titleEn: privTitleEn,
        titleAm: privTitleAm,
        bodyEn: privBodyEn,
        bodyAm: privBodyAm,
        isActive: true,
      };
      if (editingPrivateId) {
        await announcementsApi.update(editingPrivateId, payload);
      } else {
        await announcementsApi.create(payload);
      }
      resetPrivateForm();
      await load();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Save failed.', 'ማስቀመጥ አልተሳካም።'),
      );
    }
  };

  const startEditPrivate = (a: PrivateAnnouncementDto) => {
    setEditingPrivateId(a.id);
    setPrivTitleEn(a.titleEn);
    setPrivTitleAm(a.titleAm);
    setPrivBodyEn(a.bodyEn);
    setPrivBodyAm(a.bodyAm);
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="rounded-2xl bg-gradient-to-r from-burgundy-900 to-burgundy-950 p-5 text-parchment-50 shadow-md flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sacredGold-400">
          <FileText className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-serif text-xl sm:text-3xl font-bold">
            {t('Bilingual Public CMS & Private Announcements', 'የድረ-ገጽ ይዘት እና የውስጥ ማስታወቂያዎች')}
          </h1>
          <p className="text-xs text-parchment-200/85 mt-0.5">
            {t(
              'Publish news, mission, gallery, and member-only announcements',
              'ዜናዎችን፣ ተልዕኮን፣ ፎቶዎችን እና የአባላት የውስጥ ማስታወቂያዎችን ያትሙ',
            )}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSavePublic}
        className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-bold text-burgundy-900">
            {editingPublicId
              ? t('Edit Public Website Content', 'የሕዝብ ድረ-ገጽ ይዘት አርትዕ')
              : t('Publish Public Website Content', 'የሕዝብ ድረ-ገጽ ይዘት አትም')}
          </h2>
          {editingPublicId && (
            <button
              type="button"
              onClick={resetPublicForm}
              className="text-xs font-semibold text-ink-700 hover:underline"
            >
              {t('Cancel Edit', 'አርትዖቱን ሰርዝ')}
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ContentCategory)}
            className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
          >
            <option value="NEWS">{categoryLabel('NEWS')}</option>
            <option value="ACTIVITY">{categoryLabel('ACTIVITY')}</option>
            <option value="GALLERY">{categoryLabel('GALLERY')}</option>
            <option value="ABOUT">{categoryLabel('ABOUT')}</option>
            <option value="MISSION">{categoryLabel('MISSION')}</option>
          </select>
          <input
            type="text"
            placeholder={t('slug-like-this', 'መለያ ስም (ለምሳሌ፡ ዜና-2019)')}
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            required
            className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="url"
            placeholder={t('Optional Image URL', 'የምስል አድራሻ (አማራጭ)')}
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            placeholder={t('Title (English)', 'ርዕስ (በእንግሊዝኛ)')}
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            required
            className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder={t('Title (Amharic)', 'ርዕስ (በአማርኛ)')}
            value={titleAm}
            onChange={(e) => setTitleAm(e.target.value)}
            required
            className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
          />
          <textarea
            rows={3}
            placeholder={t('Body (English)', 'ዝርዝር ጽሑፍ (በእንግሊዝኛ)')}
            value={bodyEn}
            onChange={(e) => setBodyEn(e.target.value)}
            required
            className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
          />
          <textarea
            rows={3}
            placeholder={t('Body (Amharic)', 'ዝርዝር ጽሑፍ (በአማርኛ)')}
            value={bodyAm}
            onChange={(e) => setBodyAm(e.target.value)}
            required
            className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 items-end">
          <EthiopianDatePicker
            label={t('Event / Publication Date (Ethiopian Calendar)', 'የዝግጅት / የሕትመት ቀን (በኢትዮጵያ ዘመን አቆጣጠር)')}
            year={publishEthDate.year}
            month={publishEthDate.month}
            day={publishEthDate.day}
            showTodayButton
            onChange={(next) =>
              setPublishEthDate({
                year: next.year,
                month: next.month,
                day: next.day,
              })
            }
          />

          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 accent-burgundy-800"
              />
              {t('Publish immediately', 'ወዲያውኑ ይታተም')}
            </label>
            <button
              type="submit"
              className="rounded-xl bg-burgundy-800 px-5 py-2 text-sm font-semibold text-parchment-50"
            >
              {editingPublicId
                ? t('Update Public Entry', 'የሕዝብ ይዘቱን አዘምን')
                : t('Save Public Entry', 'የሕዝብ ይዘቱን አስቀምጥ')}
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-parchment-200 space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between text-xs bg-white rounded-xl px-3 py-2 border border-parchment-200"
            >
              <span>
                <strong>[{categoryLabel(item.category)}]</strong>{' '}
                {lang === 'am' ? item.titleAm || item.titleEn : item.titleEn || item.titleAm} —{' '}
                {item.isPublished
                  ? t('Published', 'ታትሟል')
                  : t('Draft', 'ረቂቅ')}
                {item.publishedAt
                  ? ` · ${formatIsoToEthiopian(item.publishedAt, lang)}`
                  : ''}
              </span>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => startEditPublic(item)}
                  className="text-olive-800 font-semibold hover:underline"
                >
                  {t('Edit', 'አርትዕ')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void adminApi
                      .updateContent(item.id, { isPublished: !item.isPublished })
                      .then(load)
                  }
                  className="text-burgundy-800 font-semibold hover:underline"
                >
                  {item.isPublished
                    ? t('Unpublish', 'አውርድ')
                    : t('Publish', 'አትም')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void adminApi.deleteContent(item.id).then(load)
                  }
                  className="text-red-700 font-semibold hover:underline"
                >
                  {t('Delete', 'ሰርዝ')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </form>

      <form
        onSubmit={handleSavePrivate}
        className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-bold text-burgundy-900">
            {editingPrivateId
              ? t('Edit Private Deacon Announcement', 'የውስጥ ማስታወቂያ አርትዕ')
              : t('Post Private Deacon Announcement', 'የውስጥ ማስታወቂያ ላክ')}
          </h2>
          {editingPrivateId && (
            <button
              type="button"
              onClick={resetPrivateForm}
              className="text-xs font-semibold text-ink-700 hover:underline"
            >
              {t('Cancel Edit', 'አርትዖቱን ሰርዝ')}
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            placeholder={t('Private Title (English)', 'የውስጥ ማስታወቂያ ርዕስ (በእንግሊዝኛ)')}
            value={privTitleEn}
            onChange={(e) => setPrivTitleEn(e.target.value)}
            required
            className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder={t('Private Title (Amharic)', 'የውስጥ ማስታወቂያ ርዕስ (በአማርኛ)')}
            value={privTitleAm}
            onChange={(e) => setPrivTitleAm(e.target.value)}
            required
            className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            placeholder={t('Message (English)', 'መልዕክት (በእንግሊዝኛ)')}
            value={privBodyEn}
            onChange={(e) => setPrivBodyEn(e.target.value)}
            required
            className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            placeholder={t('Message (Amharic)', 'መልዕክት (በአማርኛ)')}
            value={privBodyAm}
            onChange={(e) => setPrivBodyAm(e.target.value)}
            required
            className="rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-olive-800 px-5 py-2 text-sm font-semibold text-parchment-50"
        >
          {editingPrivateId
            ? t('Update Private Announcement', 'የውስጥ ማስታወቂያውን አዘምን')
            : t('Post Private Announcement', 'የውስጥ ማስታወቂያውን ለጥፍ')}
        </button>

        <div className="pt-3 space-y-2">
          {announcements.map((a) => (
            <div
              key={a.id}
              className="flex items-center justify-between text-xs bg-white rounded-xl px-3 py-2 border border-parchment-200"
            >
              <span>
                {lang === 'am' ? a.titleAm || a.titleEn : a.titleEn || a.titleAm}
              </span>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => startEditPrivate(a)}
                  className="text-olive-800 font-semibold hover:underline"
                >
                  {t('Edit', 'አርትዕ')}
                </button>
                <button
                  type="button"
                  onClick={() => void announcementsApi.delete(a.id).then(load)}
                  className="text-red-700 font-semibold hover:underline"
                >
                  {t('Delete', 'ሰርዝ')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </form>
    </div>
  );
}

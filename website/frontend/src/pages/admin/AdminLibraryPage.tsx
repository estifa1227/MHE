import { useEffect, useState } from 'react';
import type { LiturgicalCategory } from '@mahbere/shared';
import { BookOpen, Link2, UploadCloud } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  adminApi,
  ApiClientError,
  type LiturgicalResourceDto,
} from '../../lib/api';

const CATEGORY_OPTIONS: Array<{
  value: LiturgicalCategory;
  labelEn: string;
  labelAm: string;
}> = [
  { value: 'METSAHFT', labelEn: 'Metsahft — Books & Texts', labelAm: 'መጻሕፍት' },
  { value: 'ZEMA', labelEn: 'Zema — Chants', labelAm: 'ዜማ' },
  { value: 'ZIK', labelEn: 'Zik', labelAm: 'ዝክ' },
  { value: 'MEZMUR', labelEn: 'Mezmur — Hymns', labelAm: 'መዝሙር' },
  { value: 'OTHER', labelEn: 'Other', labelAm: 'ሌላ' },
];

function formatCategoryLabel(category: LiturgicalCategory, lang: 'en' | 'am'): string {
  const found = CATEGORY_OPTIONS.find((c) => c.value === category);
  if (!found) return category;
  return lang === 'am' ? found.labelAm : found.labelEn;
}

function formatMediaTypeLabel(mediaType: string, lang: 'en' | 'am'): string {
  switch (mediaType) {
    case 'AUDIO':
      return lang === 'am' ? 'ድምፅ' : 'Audio';
    case 'PDF':
      return lang === 'am' ? 'ፒዲኤፍ' : 'PDF';
    case 'VIDEO':
      return lang === 'am' ? 'ቪዲዮ' : 'Video';
    case 'EXTERNAL_LINK':
      return lang === 'am' ? 'ውጫዊ ሊንክ' : 'External Link';
    default:
      return mediaType;
  }
}

function formatBytes(bytes: number | null, lang: 'en' | 'am'): string {
  if (!bytes) return '—';
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} ${lang === 'am' ? 'ኪባ' : 'KB'}`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} ${lang === 'am' ? 'ሜባ' : 'MB'}`;
}

export function AdminLibraryPage() {
  const { lang, t } = useLanguage();
  const [resources, setResources] = useState<LiturgicalResourceDto[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sourceMode, setSourceMode] = useState<'FILE' | 'LINK'>('FILE');

  const [titleAmharic, setTitleAmharic] = useState('');
  const [titleEnglish, setTitleEnglish] = useState('');
  const [category, setCategory] = useState<LiturgicalCategory>('METSAHFT');
  const [description, setDescription] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const res = await adminApi.getLibrary();
    setResources(res.resources);
  };

  useEffect(() => {
    void load();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setSourceMode('FILE');
    setTitleAmharic('');
    setTitleEnglish('');
    setCategory('METSAHFT');
    setDescription('');
    setExternalUrl('');
    setIsPublished(true);
    setSelectedFile(null);
    setUploadProgress(null);
  };

  const submitResource = async () => {
    setError(null);
    setMessage(null);

    try {
      if (editingId) {
        await adminApi.updateLibraryResource(editingId, {
          titleAmharic,
          titleEnglish,
          description: description.trim() || null,
          category,
          isPublished,
        });
        setMessage(t('Liturgical resource updated.', 'መንፈሳዊ ሀብቱ ተዘምኗል።'));
        resetForm();
        await load();
        return;
      }

      if (sourceMode === 'LINK') {
        await adminApi.createLibraryLink({
          titleAmharic,
          titleEnglish,
          description: description.trim() || null,
          category,
          externalUrl,
          isPublished,
        });
        setMessage(t('External liturgical link saved.', 'ውጫዊ ሊንኩ ተቀምጧል።'));
        resetForm();
        await load();
        return;
      }

      if (!selectedFile) {
        setError(
          t(
            'Please select or drop a PDF, MP3, M4A, WAV, or MP4 file.',
            'እባክዎ ፒዲኤፍ፣ MP3፣ M4A፣ WAV ወይም MP4 ፋይል ይምረጡ።',
          ),
        );
        return;
      }

      setUploadProgress(0);
      await adminApi.uploadLibraryFileDirectOrMultipart(
        {
          titleAmharic,
          titleEnglish,
          description: description.trim() || null,
          category,
          isPublished,
        },
        selectedFile,
        (pct) => {
          setUploadProgress(pct);
        },
      );
      setMessage(
        t('Liturgical resource uploaded successfully.', 'መንፈሳዊ ሀብቱ በተሳካ ሁኔታ ተጭኗል።'),
      );
      resetForm();
      await load();
    } catch (err) {
      setUploadProgress(null);
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Operation failed.', 'ተግባሩ አልተሳካም።'),
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitResource();
  };

  const startEdit = (item: LiturgicalResourceDto) => {
    setEditingId(item.id);
    setTitleAmharic(item.titleAmharic);
    setTitleEnglish(item.titleEnglish);
    setCategory(item.category);
    setDescription(item.description ?? '');
    setIsPublished(item.isPublished);
  };

  const handleDelete = async (item: LiturgicalResourceDto) => {
    const titleLabel =
      lang === 'am'
        ? item.titleAmharic || item.titleEnglish
        : item.titleEnglish || item.titleAmharic;
    if (
      !window.confirm(
        t(
          `Delete "${titleLabel}" permanently?`,
          `«${titleLabel}»ን እስከመጨረሻው ይሰርዙ?`,
        ),
      )
    ) {
      return;
    }
    setError(null);
    setMessage(null);
    try {
      await adminApi.deleteLibraryResource(item.id);
      setMessage(t('Resource deleted.', 'መረጃው ተሰርዟል።'));
      await load();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Delete failed.', 'መሰረዝ አልተቻለም።'),
      );
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-burgundy-900 to-burgundy-950 p-5 text-parchment-50 shadow-md flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sacredGold-400">
          <BookOpen className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-serif text-xl sm:text-3xl font-bold">
            {t('Metsahft & Zema Library Management', 'የመጻሕፍት እና የዜማ ቤተ-መጻሕፍት አስተዳደር')}
          </h1>
          <p className="text-xs text-parchment-200/85 mt-0.5">
            {t(
              'Private to approved Mahbere deacons. Supports PDFs (up to 50 MB) and Audio/Video (up to 150 MB).',
              'ለተፈቀደላቸው ዲያቆናት ብቻ — ፒዲኤፍ እስከ 50 ሜባ፣ ድምፅ/ቪዲዮ እስከ 150 ሜባ ይደግፋል።',
            )}
          </p>
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-olive-700/40 bg-olive-800/10 px-4 py-2.5 text-xs font-semibold text-olive-900">
          {message}
        </div>
      )}
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          <span>{error}</span>
          {sourceMode === 'FILE' && selectedFile && !editingId && (
            <button
              type="button"
              disabled={uploadProgress !== null}
              onClick={() => void submitResource()}
              className="rounded-md border border-red-400 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
            >
              {t('Retry Upload', 'መጫኑን እንደገና ሞክር')}
            </button>
          )}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-parchment-300 bg-parchment-50 p-6 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-bold text-burgundy-900">
            {editingId
              ? t('Edit Liturgical Resource', 'መንፈሳዊ ሀብት አርትዕ')
              : t('Upload Liturgical Resource', 'መንፈሳዊ ሀብት ጫን')}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-ink-700 hover:underline"
            >
              {t('Cancel Edit', 'አርትዖቱን ሰርዝ')}
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold">
              {t('Title (Amharic) *', 'ርዕስ (በአማርኛ) *')}
            </label>
            <input
              type="text"
              required
              value={titleAmharic}
              onChange={(e) => setTitleAmharic(e.target.value)}
              placeholder={t('e.g., Widase Mariam Zema (Amharic)', 'ለምሳሌ፦ ውዳሴ ማርያም ዜማ')}
              className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">
              {t('Title (English) *', 'ርዕስ (በእንግሊዝኛ) *')}
            </label>
            <input
              type="text"
              required
              value={titleEnglish}
              onChange={(e) => setTitleEnglish(e.target.value)}
              placeholder={t('e.g., Widase Mariam Zema', 'ለምሳሌ፦ ውዳሴ ማርያም ዜማ (በእንግሊዝኛ)')}
              className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold">
              {t('Category *', 'ምድብ *')}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as LiturgicalCategory)}
              className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            >
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {lang === 'am' ? c.labelAm : c.labelEn}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold">
              {t('Description (Optional)', 'መግለጫ (አማራጭ)')}
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t(
                'Brief notes on edition, tone, or usage',
                'ስለ ቅጂው ወይም ዜማው አጭር ማብራሪያ',
              )}
              className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
            />
          </div>
        </div>

        {!editingId && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSourceMode('FILE')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                  sourceMode === 'FILE'
                    ? 'bg-burgundy-800 text-white'
                    : 'border border-parchment-300 bg-white text-ink-800'
                }`}
              >
                <UploadCloud className="h-3.5 w-3.5" />
                {t('Upload File (PDF / Audio / Video)', 'ፋይል ጫን (ፒዲኤፍ / ድምፅ / ቪዲዮ)')}
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('LINK')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                  sourceMode === 'LINK'
                    ? 'bg-burgundy-800 text-white'
                    : 'border border-parchment-300 bg-white text-ink-800'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                {t('External Link', 'ውጫዊ ሊንክ')}
              </button>
            </div>

            {sourceMode === 'FILE' ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) setSelectedFile(dropped);
                }}
                className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                  dragging
                    ? 'border-burgundy-800 bg-burgundy-800/5'
                    : 'border-parchment-300 bg-white'
                }`}
              >
                <UploadCloud className="mx-auto h-8 w-8 text-burgundy-800" />
                <p className="mt-2 text-sm font-medium text-ink-900">
                  {selectedFile
                    ? t(
                        `Selected: ${selectedFile.name} (${formatBytes(selectedFile.size, lang)})`,
                        `የተመረጠው፦ ${selectedFile.name} (${formatBytes(selectedFile.size, lang)})`,
                      )
                    : t(
                        'Drag & drop PDF, MP3, M4A, WAV, or MP4 here, or click to browse',
                        'ፒዲኤፍ፣ ድምፅ ወይም ቪዲዮ ፋይል እዚህ ያስቀምጡ ወይም ይምረጡ',
                      )}
                </p>
                <p className="mt-1 text-xs text-ink-700">
                  {t(
                    'PDF max 50 MB · Audio/Video max 150 MB',
                    'ፒዲኤፍ እስከ 50 ሜባ · ድምፅ/ቪዲዮ እስከ 150 ሜባ',
                  )}
                </p>
                <input
                  type="file"
                  accept=".pdf,.mp3,.m4a,.wav,.mp4,application/pdf,audio/*,video/mp4"
                  onChange={(e) =>
                    setSelectedFile(e.target.files?.[0] ?? null)
                  }
                  className="mt-3 text-xs"
                />

                {uploadProgress !== null && (
                  <div className="mt-4 max-w-md mx-auto">
                    <div className="flex justify-between text-xs font-semibold text-burgundy-900 mb-1">
                      <span>{t('Uploading...', 'በመጫን ላይ...')}</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-parchment-200 overflow-hidden">
                      <div
                        className="h-full bg-burgundy-800 transition-all"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold">
                  {t('External Resource URL *', 'የውጫዊ መረጃ አድራሻ *')}
                </label>
                <input
                  type="url"
                  required
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4 w-4 accent-burgundy-800"
            />
            {t('Published to Approved Deacons', 'ለጸደቁ ዲያቆናት ይታይ')}
          </label>
          <button
            type="submit"
            disabled={uploadProgress !== null}
            className="rounded-xl bg-burgundy-800 px-5 py-2.5 text-sm font-semibold text-parchment-50 hover:bg-burgundy-900 disabled:opacity-60"
          >
            {editingId
              ? t('Save Changes', 'ለውጦችን አስቀምጥ')
              : t('Upload Resource', 'ሀብቱን ጫን')}
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 sm:p-6 shadow-sm">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-burgundy-900 mb-4">
          {t('Uploaded Resources', 'የተጫኑ መንፈሳዊ ሀብቶች')} ({resources.length})
        </h2>

        <div className="space-y-3 sm:hidden">
          {resources.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-parchment-300 bg-white p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-burgundy-900 break-words">
                    {lang === 'am'
                      ? r.titleAmharic || r.titleEnglish
                      : r.titleEnglish || r.titleAmharic}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    r.isPublished
                      ? 'bg-olive-50 text-olive-800 border border-olive-700/20'
                      : 'bg-amber-50 text-amber-800 border border-amber-700/20'
                  }`}
                >
                  {r.isPublished
                    ? t('Published', 'ታትሟል')
                    : t('Draft', 'ረቂቅ')}
                </span>
              </div>
              <p className="text-xs text-ink-700">
                <span className="font-semibold">
                  {formatCategoryLabel(r.category, lang)}
                </span>{' '}
                · {formatMediaTypeLabel(r.mediaType, lang)} ·{' '}
                {formatBytes(r.fileSizeBytes, lang)}
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => startEdit(r)}
                  className="min-h-[44px] rounded-lg border border-olive-700/30 bg-olive-50 px-2 py-2 text-xs font-semibold text-olive-800 hover:bg-olive-100"
                >
                  {t('Edit', 'አርትዕ')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void adminApi
                      .updateLibraryResource(r.id, {
                        isPublished: !r.isPublished,
                      })
                      .then(load)
                  }
                  className="min-h-[44px] rounded-lg border border-burgundy-800/30 bg-parchment-50 px-2 py-2 text-xs font-semibold text-burgundy-800 hover:bg-parchment-100"
                >
                  {r.isPublished ? t('Unpublish', 'አውርድ') : t('Publish', 'አትም')}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(r)}
                  className="min-h-[44px] rounded-lg border border-red-700/30 bg-red-50 px-2 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  {t('Delete', 'ሰርዝ')}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-parchment-300 text-xs uppercase text-ink-700">
                <th className="py-2">{t('Title', 'ርዕስ')}</th>
                <th className="py-2">{t('Category', 'ምድብ')}</th>
                <th className="py-2">{t('Type / Size', 'ዓይነት / መጠን')}</th>
                <th className="py-2">{t('Status', 'ሁኔታ')}</th>
                <th className="py-2">{t('Actions', 'እርምጃዎች')}</th>
              </tr>
            </thead>
            <tbody>
              {resources.map((r) => (
                <tr key={r.id} className="border-b border-parchment-200 last:border-0">
                  <td className="py-3">
                    <p className="font-semibold text-burgundy-900">
                      {lang === 'am'
                        ? r.titleAmharic || r.titleEnglish
                        : r.titleEnglish || r.titleAmharic}
                    </p>
                  </td>
                  <td className="py-3 font-semibold">
                    {formatCategoryLabel(r.category, lang)}
                  </td>
                  <td className="py-3 text-xs">
                    {formatMediaTypeLabel(r.mediaType, lang)} ·{' '}
                    {formatBytes(r.fileSizeBytes, lang)}
                  </td>
                  <td className="py-3">
                    <span
                      className={`font-semibold ${
                        r.isPublished ? 'text-olive-800' : 'text-amber-700'
                      }`}
                    >
                      {r.isPublished
                        ? t('Published', 'ታትሟል')
                        : t('Draft', 'ረቂቅ')}
                    </span>
                  </td>
                  <td className="py-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(r)}
                        className="text-olive-800 font-semibold hover:underline"
                      >
                        {t('Edit', 'አርትዕ')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void adminApi
                            .updateLibraryResource(r.id, {
                              isPublished: !r.isPublished,
                            })
                            .then(load)
                        }
                        className="text-burgundy-800 font-semibold hover:underline"
                      >
                        {r.isPublished
                          ? t('Unpublish', 'አውርድ')
                          : t('Publish', 'አትም')}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(r)}
                        className="text-red-700 font-semibold hover:underline"
                      >
                        {t('Delete', 'ሰርዝ')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

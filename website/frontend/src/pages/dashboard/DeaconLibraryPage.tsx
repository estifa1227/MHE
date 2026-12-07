import { useEffect, useRef, useState } from 'react';
import type { LiturgicalCategory } from '@mahbere/shared';
import {
  BookOpen,
  Download,
  ExternalLink,
  FileText,
  Headphones,
  Pause,
  Play,
  Search,
  Video,
  X,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  ApiClientError,
  deaconApi,
  type LiturgicalResourceDto,
} from '../../lib/api';

const FILTER_TABS: Array<{
  key: LiturgicalCategory | 'ALL';
  labelEn: string;
  labelAm: string;
}> = [
  { key: 'ALL', labelEn: 'All', labelAm: 'ሁሉም' },
  { key: 'METSAHFT', labelEn: 'Metsahft', labelAm: 'መጻሕፍት' },
  { key: 'ZEMA', labelEn: 'Zema', labelAm: 'ዜማ' },
  { key: 'ZIK', labelEn: 'Zik', labelAm: 'ዝክ' },
  { key: 'MEZMUR', labelEn: 'Mezmur', labelAm: 'መዝሙር' },
];

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatSize(bytes: number | null, lang: 'en' | 'am'): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} ${lang === 'am' ? 'ኪባ' : 'KB'}`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} ${lang === 'am' ? 'ሜባ' : 'MB'}`;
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

function formatCategoryLabel(category: string, lang: 'en' | 'am'): string {
  const found = FILTER_TABS.find((tab) => tab.key === category);
  if (!found) return category;
  return lang === 'am' ? found.labelAm : found.labelEn;
}

function InlineAudioPlayer({
  resource,
  onDownload,
}: {
  resource: LiturgicalResourceDto;
  onDownload: (r: LiturgicalResourceDto) => void;
}) {
  const { t } = useLanguage();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaIsBlob, setMediaIsBlob] = useState(false);
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (mediaUrl && mediaIsBlob) URL.revokeObjectURL(mediaUrl);
    };
  }, [mediaUrl, mediaIsBlob]);

  const togglePlay = async () => {
    setError(null);
    if (!mediaUrl) {
      setLoading(true);
      try {
        const access = await deaconApi.getLibraryFileAccess(resource.id);
        setMediaUrl(access.url);
        setMediaIsBlob(access.isBlob);
        setTimeout(() => {
          void audioRef.current?.play();
        }, 40);
      } catch (err) {
        setError(
          err instanceof ApiClientError
            ? err.message
            : t('Unable to load audio', 'ድምፁን መጫን አልተቻለም'),
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      await audio.play();
    } else {
      audio.pause();
    }
  };

  return (
    <div className="mt-3 rounded-xl border border-parchment-300 bg-parchment-100 p-3 space-y-2">
      {mediaUrl && (
        <audio
          ref={audioRef}
          src={mediaUrl}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        />
      )}

      <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
        <button
          type="button"
          onClick={() => void togglePlay()}
          disabled={loading}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-burgundy-800 text-sacredGold-400 hover:bg-burgundy-900 shrink-0"
          aria-label={playing ? t('Pause', 'አቁም') : t('Play', 'አጫውት')}
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>

        <div className="flex-1 min-w-[140px]">
          <input
            type="range"
            min={0}
            max={duration || 0}
            value={currentTime}
            disabled={!mediaUrl || duration === 0}
            onChange={(e) => {
              const t = Number(e.target.value);
              if (audioRef.current) audioRef.current.currentTime = t;
              setCurrentTime(t);
            }}
            className="w-full accent-burgundy-800"
          />
          <div className="flex justify-between text-[11px] text-ink-700">
            <span>{loading ? t('Loading track...', 'በመጫን ላይ...') : formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onDownload(resource)}
          className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-parchment-300 bg-white px-3 py-2 text-xs font-semibold text-burgundy-900 hover:bg-parchment-200 shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          {t('Download', 'አውርድ')}
        </button>
      </div>

      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  );
}

export function DeaconLibraryPage() {
  const { lang, t } = useLanguage();
  const [resources, setResources] = useState<LiturgicalResourceDto[]>([]);
  const [category, setCategory] = useState<LiturgicalCategory | 'ALL'>('ALL');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [pdfPreview, setPdfPreview] = useState<{
    resource: LiturgicalResourceDto;
    url: string;
    isBlob: boolean;
  } | null>(null);
  const [videoPreview, setVideoPreview] = useState<{
    resource: LiturgicalResourceDto;
    url: string;
    isBlob: boolean;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    deaconApi
      .getLibrary(category === 'ALL' ? undefined : category, query)
      .then((res) => setResources(res.resources))
      .catch(() => setResources([]))
      .finally(() => setLoading(false));
  }, [category, query]);

  useEffect(() => {
    return () => {
      if (pdfPreview?.isBlob) URL.revokeObjectURL(pdfPreview.url);
    };
  }, [pdfPreview]);

  useEffect(() => {
    return () => {
      if (videoPreview?.isBlob) URL.revokeObjectURL(videoPreview.url);
    };
  }, [videoPreview]);

  const handleDownload = async (resource: LiturgicalResourceDto) => {
    setError(null);
    try {
      const access = await deaconApi.getLibraryFileAccess(resource.id, true);
      const a = document.createElement('a');
      a.href = access.url;
      a.download = resource.titleEnglish.replace(/[^a-zA-Z0-9._-]+/g, '_');
      document.body.appendChild(a);
      a.click();
      a.remove();
      if (access.isBlob) {
        setTimeout(() => URL.revokeObjectURL(access.url), 1000);
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Download failed', 'ማውረድ አልተቻለም'),
      );
    }
  };

  const openPdfReader = async (resource: LiturgicalResourceDto) => {
    setError(null);
    try {
      const access = await deaconApi.getLibraryFileAccess(resource.id, false);
      setPdfPreview({ resource, url: access.url, isBlob: access.isBlob });
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Unable to open PDF', 'ፒዲኤፉን መክፈት አልተቻለም'),
      );
    }
  };

  const openVideoPlayer = async (resource: LiturgicalResourceDto) => {
    setError(null);
    try {
      const access = await deaconApi.getLibraryFileAccess(resource.id, false);
      setVideoPreview({ resource, url: access.url, isBlob: access.isBlob });
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Unable to load video', 'ቪዲዮውን መጫን አልተቻለም'),
      );
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-burgundy-900 to-burgundy-950 p-5 text-parchment-50 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sacredGold-400">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-serif text-xl sm:text-3xl font-bold">
              {t('Metsahft & Zema', 'መጻሕፍት እና ዜማ')}
            </h1>
            <p className="text-xs text-parchment-200/85 mt-0.5">
              {t(
                'Private liturgical books, Zema chants, Zik, and Mezmur for approved Mahbere deacons',
                'ለተፈቀደላቸው የማኅበሩ ዲያቆናት የተዘጋጁ መንፈሳዊ መጻሕፍት፣ ዜማ፣ ዝክ እና መዝሙር',
              )}
            </p>
          </div>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-ink-700 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('Search Amharic or English...', 'በአማርኛ ወይም በእንግሊዝኛ ይፈልጉ...')}
            className="w-full min-h-[44px] rounded-xl border border-parchment-300 bg-white text-ink-900 pl-9 pr-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setCategory(tab.key)}
            className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              category === tab.key
                ? 'bg-burgundy-800 text-parchment-50 shadow-xs'
                : 'border border-parchment-300 bg-white text-ink-800 hover:bg-parchment-200'
            }`}
          >
            {t(tab.labelEn, tab.labelAm)}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Inline PDF Reader Panel */}
      {pdfPreview && (
        <div className="rounded-2xl border border-burgundy-800/40 bg-parchment-50 p-4 shadow-md space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-serif text-xl font-bold text-burgundy-900">
                {lang === 'am'
                  ? pdfPreview.resource.titleAmharic || pdfPreview.resource.titleEnglish
                  : pdfPreview.resource.titleEnglish || pdfPreview.resource.titleAmharic}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPdfPreview(null)}
              className="rounded-lg border border-parchment-300 p-1.5 text-ink-800 hover:bg-parchment-200"
              aria-label={t('Close PDF reader', 'የፒዲኤፍ ማንበቢያውን ዝጋ')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <iframe
            src={pdfPreview.url}
            title={
              lang === 'am'
                ? pdfPreview.resource.titleAmharic || pdfPreview.resource.titleEnglish
                : pdfPreview.resource.titleEnglish || pdfPreview.resource.titleAmharic
            }
            className="w-full h-[65vh] sm:h-[540px] rounded-xl border border-parchment-300 bg-white"
          />
        </div>
      )}

      {/* Inline Video Player Panel */}
      {videoPreview && (
        <div className="rounded-2xl border border-burgundy-800/40 bg-parchment-50 p-4 shadow-md space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-serif text-xl font-bold text-burgundy-900">
              {lang === 'am'
                ? videoPreview.resource.titleAmharic || videoPreview.resource.titleEnglish
                : videoPreview.resource.titleEnglish || videoPreview.resource.titleAmharic}
            </p>
            <button
              type="button"
              onClick={() => setVideoPreview(null)}
              className="rounded-lg border border-parchment-300 p-1.5 text-ink-800 hover:bg-parchment-200"
              aria-label={t('Close video player', 'የቪዲዮ ማጫወቻውን ዝጋ')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <video
            src={videoPreview.url}
            controls
            className="w-full max-h-[460px] rounded-xl bg-black"
          />
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-8 text-sm text-ink-700">
          {t('Loading liturgical library...', 'የመንፈሳዊ መጻሕፍት ቤቱን በመጫን ላይ...')}
        </div>
      ) : resources.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-parchment-300 bg-parchment-50 p-8 text-sm text-ink-700">
          {t('No liturgical resources match this filter yet.', 'ከዚህ ማጣሪያ ጋር የሚዛመድ መረጃ አልተገኘም።')}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {resources.map((r) => (
            <article
              key={r.id}
              className="rounded-2xl border border-parchment-300 bg-parchment-50 p-5 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-block rounded-full bg-parchment-200 px-2.5 py-0.5 text-[11px] font-bold text-burgundy-900">
                      {formatCategoryLabel(r.category, lang)} ·{' '}
                      {formatMediaTypeLabel(r.mediaType, lang)}
                      {r.fileSizeBytes ? ` · ${formatSize(r.fileSizeBytes, lang)}` : ''}
                    </span>
                    <h2 className="mt-2 font-serif text-xl font-bold text-burgundy-900">
                      {lang === 'am'
                        ? r.titleAmharic || r.titleEnglish
                        : r.titleEnglish || r.titleAmharic}
                    </h2>
                  </div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-burgundy-800/10 text-burgundy-900 shrink-0">
                    {r.mediaType === 'AUDIO' ? (
                      <Headphones className="h-4 w-4" />
                    ) : r.mediaType === 'VIDEO' ? (
                      <Video className="h-4 w-4" />
                    ) : (
                      <FileText className="h-4 w-4" />
                    )}
                  </div>
                </div>

                {r.description && (
                  <p className="mt-2 text-xs text-ink-700 leading-relaxed">
                    {r.description}
                  </p>
                )}
              </div>

              {r.mediaType === 'AUDIO' && (
                <InlineAudioPlayer resource={r} onDownload={handleDownload} />
              )}

              {r.mediaType === 'PDF' && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void openPdfReader(r)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-burgundy-800 px-3.5 py-2 text-xs font-semibold text-parchment-50 hover:bg-burgundy-900"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    {t('Read PDF Inline', 'ፒዲኤፉን እዚህ አንብብ')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownload(r)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-parchment-300 bg-white px-3.5 py-2 text-xs font-semibold text-burgundy-900 hover:bg-parchment-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t('Download PDF', 'ፒዲኤፍ አውርድ')}
                  </button>
                </div>
              )}

              {r.mediaType === 'VIDEO' && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void openVideoPlayer(r)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-burgundy-800 px-3.5 py-2 text-xs font-semibold text-parchment-50 hover:bg-burgundy-900"
                  >
                    <Video className="h-3.5 w-3.5" />
                    {t('Play Video', 'ቪዲዮ አጫውት')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownload(r)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-parchment-300 bg-white px-3.5 py-2 text-xs font-semibold text-burgundy-900 hover:bg-parchment-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t('Download', 'አውርድ')}
                  </button>
                </div>
              )}

              {r.mediaType === 'EXTERNAL_LINK' && (
                <div className="mt-4">
                  <a
                    href={r.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-olive-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-olive-900"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {t('Open External Resource', 'ውጫዊ መረጃ ክፈት')}
                  </a>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

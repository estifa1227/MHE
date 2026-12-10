import type {
  AccountStatus,
  AttendanceStatus,
  ContentCategory,
  EthiopianCalendarDayInfo,
  LiturgicalCategory,
  LiturgicalMediaType,
  MewachoPaymentMethod,
  MewachoStatus,
  NotificationDeliveryStatus,
  Role,
  SiteIdentityConfig,
  YearlyCommitteeRole,
  YearlyCommitteeStatus,
  ZikrTeraStatus,
} from '@mahbere/shared';

export interface PublicContentItem {
  id: string;
  category: ContentCategory;
  slug: string;
  titleEn: string;
  titleAm: string;
  summaryEn: string | null;
  summaryAm: string | null;
  bodyEn: string;
  bodyAm: string;
  imageUrl: string | null;
  isPublished?: boolean;
  sortOrder: number;
  publishedAt: string | null;
}

export interface PublicDeaconProfile {
  id: string;
  fullName: string;
  fullNameAm: string | null;
  title?: string | null;
  titleAm?: string | null;
  publicTitle: string | null;
  publicTitleAm: string | null;
  publicBio: string | null;
  publicBioAm: string | null;
  publicAchievements: string | null;
  publicAchievementsAm: string | null;
  avatarUrl: string | null;
  serviceStartYear: number | null;
}

export interface PublicOverviewResponse {
  about: PublicContentItem[];
  missions: PublicContentItem[];
  activities: PublicContentItem[];
  news: PublicContentItem[];
  gallery: PublicContentItem[];
  featuredDeacons: PublicDeaconProfile[];
  siteIdentity?: SiteIdentityConfig | null;
}

export interface MewachoContributionDto {
  id: string;
  userId?: string;
  deaconId: string;
  ethiopianYear: number;
  ethiopianMonth: number;
  ethiopianMonthNameEn: string;
  ethiopianMonthNameAm: string;
  amount: number;
  amountEtb: number;
  amountInSantim: number;
  currency: string;
  paymentMethod: MewachoPaymentMethod;
  paymentMethodLabelEn?: string;
  paymentMethodLabelAm?: string;
  transactionRef: string | null;
  receiptImageUrl: string | null;
  hasReceipt?: boolean;
  status: MewachoStatus;
  paidAt: string | null;
  verifiedAt?: string | null;
  verifiedBy?: {
    id: string;
    fullName: string;
    fullNameAm?: string | null;
    title?: string | null;
    titleAm?: string | null;
    role?: Role;
  } | null;
  receiptNumber: string | null;
  notes: string | null;
  createdAt: string;
  deacon?: {
    id: string;
    fullName: string;
    fullNameAm: string | null;
    title?: string | null;
    titleAm?: string | null;
    role?: Role;
    email: string;
  };
}

export interface MewachoMonthlyChecklistItem {
  ethiopianYear: number;
  ethiopianMonth: number;
  monthNameEn: string;
  monthNameAm: string;
  status: MewachoStatus | 'DUE';
  amountEtb: number;
  paymentMethod: MewachoPaymentMethod | null;
  contributionId: string | null;
}

export interface MewachoSummaryDto {
  totalPaidAmount: number;
  totalVerifiedSantim?: number;
  totalVerifiedEtb?: number;
  totalPendingSantim?: number;
  totalPendingEtb?: number;
  currency: string;
  paidCount: number;
  pendingCount: number;
  rejectedCount?: number;
  overdueCount: number;
  exemptCount: number;
}

export interface ChannelBreakdownItem {
  paymentMethod: MewachoPaymentMethod;
  labelEn: string;
  labelAm: string;
  verifiedCount: number;
  verifiedSantim: number;
  verifiedEtb: number;
  pendingCount: number;
  pendingSantim: number;
  pendingEtb: number;
  rejectedCount: number;
  sharePercent: number;
}

export interface MonthlyCollectionTrendItem {
  ethiopianMonth: number;
  monthNameEn: string;
  monthNameAm: string;
  verifiedCount: number;
  verifiedSantim: number;
  verifiedEtb: number;
  pendingCount: number;
  pendingSantim: number;
  pendingEtb: number;
  paidMembersCount: number;
  unpaidMembersCount: number;
}

export interface FinanceReportDto {
  filters: {
    ethiopianYear?: number;
    ethiopianMonth?: number;
    paymentMethod?: MewachoPaymentMethod;
    status?: MewachoStatus;
  };
  summary: {
    currency: string;
    totalVerifiedSantim: number;
    totalVerifiedEtb: number;
    verifiedCount: number;
    totalPendingSantim: number;
    totalPendingEtb: number;
    pendingCount: number;
    totalRejectedSantim: number;
    totalRejectedEtb: number;
    rejectedCount: number;
    telebirrTotalSantim: number;
    telebirrTotalEtb: number;
    cbeTotalSantim: number;
    cbeTotalEtb: number;
    mpesaTotalSantim: number;
    mpesaTotalEtb: number;
    otherBankTotalSantim: number;
    otherBankTotalEtb: number;
    cashTotalSantim: number;
    cashTotalEtb: number;
  };
  channelBreakdown: ChannelBreakdownItem[];
  monthlyTrend: MonthlyCollectionTrendItem[];
  memberCompliance: {
    totalApprovedMembers: number;
    paidMembersCount: number;
    pendingMembersCount: number;
    unpaidMembersCount: number;
    compliancePercent: number;
  };
}

export interface ActiveCommitteeDto {
  id: string;
  ethiopianYear: number;
  committeeRole: YearlyCommitteeRole;
  status: YearlyCommitteeStatus;
  notes: string | null;
  createdAt: string;
}

export interface YearlyCommitteeAssignmentDto extends ActiveCommitteeDto {
  userId: string;
  assignedById: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    fullNameAm: string | null;
    title?: string | null;
    titleAm?: string | null;
    role: Role;
    status: AccountStatus;
  };
  assignedBy?: {
    id: string;
    fullName: string;
    fullNameAm: string | null;
  };
}

export interface AuthUserProfile {
  id: string;
  email: string;
  fullName: string;
  fullNameAm: string | null;
  title?: string | null;
  titleAm?: string | null;
  phone?: string | null;
  role: Role;
  status: AccountStatus;
  telegramNotificationsEnabled?: boolean;
  isPublicProfileVisible?: boolean;
  publicTitle?: string | null;
  publicTitleAm?: string | null;
  publicBio?: string | null;
  publicBioAm?: string | null;
  publicAchievements?: string | null;
  publicAchievementsAm?: string | null;
  serviceStartYear?: number | null;
  approvedAt?: string | null;
  createdAt?: string;
  telegramLink?: { isActive: boolean; linkedAt: string } | null;
  activeCommittees?: ActiveCommitteeDto[];
}

export interface ZikrTeraAssignedDeaconDto {
  id: string;
  fullName: string;
  fullNameAm: string | null;
  title?: string | null;
  titleAm?: string | null;
  role?: Role;
  publicTitle?: string | null;
  publicTitleAm?: string | null;
  avatarUrl?: string | null;
}

export interface ZikrTeraAssignmentDto {
  id: string;
  slotNumber: number;
  deaconId: string;
  deacon: ZikrTeraAssignedDeaconDto;
}

export interface InAppNotificationDto {
  id: string;
  userId: string;
  zikrTeraId: string | null;
  type: string;
  priority: 'HIGH' | 'NORMAL';
  titleEn: string;
  titleAm: string;
  bodyEn: string;
  bodyAm: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface LiturgicalResourceDto {
  id: string;
  titleAmharic: string;
  titleEnglish: string;
  description: string | null;
  category: LiturgicalCategory;
  mediaType: LiturgicalMediaType;
  fileUrl: string;
  fileSizeBytes: number | null;
  mimeType: string | null;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  uploadedBy?: { id: string; fullName: string; fullNameAm: string | null };
}

export interface DailyLiturgicalReadingDto {
  id: string | null;
  ethiopianMonth: number;
  ethiopianDay: number;
  ethiopianYear: number | null;
  metasebiyaAmharic: string;
  metasebiyaEnglish?: string;
  fastingLabelAm?: string;
  fastingLabelEn?: string;
  misbakGeEz: string;
  misbakAmharic: string;
  synaxariumTitle: string;
  synaxariumSummary: string;
  updatedAt?: string | null;
}

export interface DailyLiturgicalResponse {
  dateInfo: EthiopianCalendarDayInfo;
  isToday: boolean;
  source: 'YEAR_OVERRIDE' | 'RECURRING' | 'EXTERNAL_API' | 'DEFAULT_MONTHLY';
  reading: DailyLiturgicalReadingDto;
}

export interface ZikrTeraEventDto {
  id: string;
  ethiopianYear: number;
  ethiopianMonth: number;
  ethiopianMonthNameEn: string;
  ethiopianMonthNameAm: string;
  referenceDay: number;
  scheduledEthiopianDay: number;
  gregorianIsoDate: string;
  status: ZikrTeraStatus;
  notes: string | null;
  confirmedAt: string | null;
  assignments: ZikrTeraAssignmentDto[];
  isCurrentUserAssigned?: boolean;
  coServants?: Array<{ id: string; fullName: string; fullNameAm: string | null }>;
}

export interface PrivateAnnouncementDto {
  id: string;
  titleEn: string;
  titleAm: string;
  bodyEn: string;
  bodyAm: string;
  isActive: boolean;
  createdAt: string;
  author?: { id: string; fullName: string; fullNameAm: string | null };
}

export interface AuditLogDto {
  id: string;
  actorId: string | null;
  action: string;
  targetEntity: string;
  targetId: string;
  metadata: unknown;
  ipAddress: string | null;
  createdAt: string;
  actor?: { id: string; fullName: string; email: string; role: Role } | null;
}

export interface NotificationLogDto {
  id: string;
  userId: string;
  zikrTeraId: string | null;
  type: string;
  status: NotificationDeliveryStatus;
  messagePreview: string | null;
  errorReason: string | null;
  sentAt: string | null;
  createdAt: string;
  user: { id: string; fullName: string; fullNameAm: string | null; email: string };
  zikrTera: {
    id: string;
    ethiopianYear: number;
    ethiopianMonth: number;
    scheduledEthiopianDay: number;
  } | null;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let accessTokenMemory: string | null = null;

export function setAccessToken(token: string | null): void {
  accessTokenMemory = token;
}

export function getAccessToken(): string | null {
  return accessTokenMemory;
}

export interface PresignUploadResponse {
  mode: 'presigned' | 'multipart';
  objectKey?: string;
  uploadUrl?: string;
  method?: 'PUT';
  requiredHeaders?: Record<string, string>;
  expiresInSeconds?: number;
}

function putFileToPresignedUrl(
  uploadUrl: string,
  file: File,
  requiredHeaders: Record<string, string> = {},
  onProgress?: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);
    for (const [k, v] of Object.entries(requiredHeaders)) {
      xhr.setRequestHeader(k, v);
    }
    if (!requiredHeaders['Content-Type'] && file.type) {
      xhr.setRequestHeader('Content-Type', file.type);
    }
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        const bodyText = xhr.responseText || '';
        const isExpired =
          xhr.status === 403 &&
          (/expired/i.test(bodyText) || /ExpiredToken/i.test(bodyText));
        reject(
          new ApiClientError(
            xhr.status,
            isExpired ? 'PRESIGNED_UPLOAD_EXPIRED' : 'STORAGE_UPLOAD_FAILED',
            isExpired
              ? 'Upload link expired before transfer finished. Click retry to request a fresh upload link.'
              : `Cloud storage upload failed (HTTP ${xhr.status})`,
          ),
        );
      }
    };
    xhr.onerror = () => {
      reject(
        new ApiClientError(
          0,
          'NETWORK_ERROR',
          'Network error while uploading directly to cloud storage',
        ),
      );
    };
    xhr.send(file);
  });
}

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessTokenSilently(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'include',
    })
      .then(async (res) => {
        const ct = (res.headers.get('content-type') ?? '').toLowerCase();
        if (!res.ok || (!ct.includes('application/json') && !ct.includes('+json'))) {
          return null;
        }
        const data = (await res.json().catch(() => null)) as {
          accessToken?: string;
        } | null;
        if (data?.accessToken) {
          accessTokenMemory = data.accessToken;
          return data.accessToken;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

const NO_AUTO_REFRESH_PATHS = new Set([
  '/auth/refresh',
  '/auth/login',
  '/auth/register',
  '/auth/logout',
]);

async function fetchWithAuthRetry(
  url: string,
  options: RequestInit = {},
  allowRefresh = true,
): Promise<Response> {
  const send = () => {
    const headers = new Headers(options.headers);
    if (accessTokenMemory) {
      headers.set('Authorization', `Bearer ${accessTokenMemory}`);
    }
    return fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });
  };

  const res = await send();
  if (res.status === 401 && allowRefresh) {
    const newToken = await refreshAccessTokenSilently();
    if (newToken) {
      return send();
    }
  }
  return res;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetchWithAuthRetry(
    `/api${path}`,
    { ...options, headers },
    !NO_AUTO_REFRESH_PATHS.has(path),
  );

  if (res.status === 204) {
    return {} as T;
  }

  const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
  const isJsonContent =
    contentType.includes('application/json') || contentType.includes('+json');

  if (!res.ok) {
    const errorPayload = isJsonContent
      ? ((await res.json().catch(() => ({}))) as {
          error?: { code?: string; message?: string };
        })
      : {};
    throw new ApiClientError(
      res.status,
      errorPayload.error?.code ??
        (res.status === 405 ? 'METHOD_NOT_ALLOWED' : 'API_ERROR'),
      errorPayload.error?.message ??
        (res.status === 405
          ? 'API endpoint rejected request method (verify API proxy configuration).'
          : 'Request failed'),
    );
  }

  if (!isJsonContent) {
    throw new ApiClientError(
      502,
      'INVALID_API_RESPONSE',
      'Expected a JSON API response but received non-JSON content.',
    );
  }

  try {
    return (await res.json()) as T;
  } catch {
    throw new ApiClientError(
      502,
      'INVALID_JSON_RESPONSE',
      'Received malformed JSON from the API server.',
    );
  }
}

export const publicApi = {
  getSiteConfig: () =>
    apiRequest<{ siteIdentity: SiteIdentityConfig | null }>('/public/site-config'),
  getOverview: () => apiRequest<PublicOverviewResponse>('/public/overview'),
  getContent: (category?: ContentCategory, limit?: number) => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (limit) params.set('limit', String(limit));
    const qs = params.toString();
    return apiRequest<{ items: PublicContentItem[] }>(
      `/public/content${qs ? `?${qs}` : ''}`,
    );
  },
  getContentBySlug: (slug: string) =>
    apiRequest<{ item: PublicContentItem }>(`/public/content/${slug}`),
  getDeacons: () =>
    apiRequest<{ deacons: PublicDeaconProfile[] }>('/public/deacons'),
  getDailyLiturgical: (params?: { month?: number; day?: number; year?: number }) => {
    const qs = new URLSearchParams();
    if (params?.month) qs.set('month', String(params.month));
    if (params?.day) qs.set('day', String(params.day));
    if (params?.year) qs.set('year', String(params.year));
    const q = qs.toString();
    return apiRequest<DailyLiturgicalResponse>(
      `/public/daily-liturgical${q ? `?${q}` : ''}`,
    );
  },
};

export const authApi = {
  register: (body: {
    email: string;
    password: string;
    fullName: string;
    fullNameAm?: string;
    title?: string;
    titleAm?: string;
    phone?: string;
    serviceStartYear?: number;
  }) =>
    apiRequest<{ message: string; user: AuthUserProfile }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    apiRequest<{ accessToken: string; user: AuthUserProfile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  refresh: () =>
    apiRequest<{ accessToken: string; user: AuthUserProfile }>('/auth/refresh', {
      method: 'POST',
    }),
  logout: () => apiRequest<{ message: string }>('/auth/logout', { method: 'POST' }),
  me: () => apiRequest<{ user: AuthUserProfile }>('/auth/me'),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    apiRequest<{ message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

export const deaconApi = {
  getZikrTeraSchedule: () =>
    apiRequest<{ events: ZikrTeraEventDto[] }>('/deacon/zikr-tera'),
  getLibrary: (category?: LiturgicalCategory, q?: string) => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (q?.trim()) params.set('q', q.trim());
    const qs = params.toString();
    return apiRequest<{ resources: LiturgicalResourceDto[] }>(
      `/deacon/library${qs ? `?${qs}` : ''}`,
    );
  },
  getLibraryFileAccess: async (
    id: string,
    download = false,
  ): Promise<{
    url: string;
    mimeType: string;
    isBlob: boolean;
    expiresInSeconds: number | null;
    expiresAt: string | null;
  }> => {
    const res = await apiRequest<{
      url: string | null;
      mimeType: string;
      fileSizeBytes?: number;
      expiresInSeconds?: number;
      expiresAt?: string;
    }>(`/deacon/library/${id}/file?format=url${download ? '&download=1' : ''}`);
    if (res.url) {
      return {
        url: res.url,
        mimeType: res.mimeType,
        isBlob: false,
        expiresInSeconds: res.expiresInSeconds ?? 3600,
        expiresAt: res.expiresAt ?? null,
      };
    }
    const blob = await deaconApi.fetchLibraryFileBlob(id, download);
    return {
      url: URL.createObjectURL(blob),
      mimeType: blob.type || res.mimeType,
      isBlob: true,
      expiresInSeconds: null,
      expiresAt: null,
    };
  },
  fetchLibraryFileBlob: async (id: string, download = false): Promise<Blob> => {
    const res = await fetchWithAuthRetry(
      `/api/deacon/library/${id}/file${download ? '?download=1' : ''}`,
    );
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as {
        error?: { code?: string; message?: string };
      };
      throw new ApiClientError(
        res.status,
        payload.error?.code ?? 'API_ERROR',
        payload.error?.message ?? 'Failed to load library resource',
      );
    }
    return res.blob();
  },
  updateProfile: (body: Record<string, unknown>) =>
    apiRequest<{ user: AuthUserProfile }>('/deacon/profile', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
};

export const notificationsApi = {
  list: () =>
    apiRequest<{
      notifications: InAppNotificationDto[];
      unreadCount: number;
    }>('/notifications'),
  markRead: (id: string) =>
    apiRequest<{ notification: InAppNotificationDto }>(
      `/notifications/${id}/read`,
      { method: 'PATCH' },
    ),
  markAllRead: () =>
    apiRequest<{ markedCount: number }>('/notifications/read-all', {
      method: 'POST',
    }),
};

export const zikrTeraApi = {
  getUpcoming: () =>
    apiRequest<{ upcoming: ZikrTeraEventDto | null }>('/zikr-tera/upcoming'),
  list: () => apiRequest<{ events: ZikrTeraEventDto[] }>('/zikr-tera'),
  create: (body: { ethiopianYear: number; ethiopianMonth: number; notes?: string }) =>
    apiRequest<{ event: ZikrTeraEventDto }>('/zikr-tera', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  assign: (
    id: string,
    body: { deaconIds: string[]; confirm: boolean; notes?: string },
  ) =>
    apiRequest<{ event: ZikrTeraEventDto }>(`/zikr-tera/${id}/assignments`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  updateStatus: (id: string, body: { status: ZikrTeraStatus; notes?: string | null }) =>
    apiRequest<{ event: ZikrTeraEventDto }>(`/zikr-tera/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  getHistory: (id: string) =>
    apiRequest<{ event: ZikrTeraEventDto; auditLogs: AuditLogDto[] }>(
      `/zikr-tera/${id}/history`,
    ),
  delete: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/zikr-tera/${id}`, { method: 'DELETE' }),
};

export const attendanceApi = {
  getMy: () =>
    apiRequest<{
      records: Array<{
        id: string;
        status: AttendanceStatus;
        notes: string | null;
        zikrTera: ZikrTeraEventDto;
      }>;
    }>('/attendance/my'),
  getRoster: (zikrTeraId: string) =>
    apiRequest<{
      event: ZikrTeraEventDto;
      roster: Array<{
        deacon: { id: string; fullName: string; fullNameAm: string | null; role: Role };
        status: AttendanceStatus | null;
        notes: string | null;
        updatedAt: string | null;
      }>;
    }>(`/attendance/zikr-tera/${zikrTeraId}`),
  saveRoster: (
    zikrTeraId: string,
    records: Array<{ deaconId: string; status: AttendanceStatus; notes?: string }>,
  ) =>
    apiRequest<{ count: number }>(`/attendance/zikr-tera/${zikrTeraId}`, {
      method: 'PUT',
      body: JSON.stringify({ records }),
    }),
  getMonthlyReport: (ethiopianYear?: number) =>
    apiRequest<{
      report: Array<
        ZikrTeraEventDto & {
          summary: {
            present: number;
            absent: number;
            excused: number;
            totalRecorded: number;
            attendanceRate: number;
          };
        }
      >;
    }>(`/attendance/reports/monthly${ethiopianYear ? `?ethiopianYear=${ethiopianYear}` : ''}`),
};

export const announcementsApi = {
  list: () =>
    apiRequest<{ announcements: PrivateAnnouncementDto[] }>('/announcements'),
  create: (body: {
    titleEn: string;
    titleAm: string;
    bodyEn: string;
    bodyAm: string;
    isActive: boolean;
  }) =>
    apiRequest<{ announcement: PrivateAnnouncementDto }>('/announcements', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  update: (
    id: string,
    body: Partial<{
      titleEn: string;
      titleAm: string;
      bodyEn: string;
      bodyAm: string;
      isActive: boolean;
    }>,
  ) =>
    apiRequest<{ announcement: PrivateAnnouncementDto }>(
      `/announcements/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      },
    ),
  delete: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/announcements/${id}`, {
      method: 'DELETE',
    }),
};

export const mewachoApi = {
  getMy: () =>
    apiRequest<{
      contributions: MewachoContributionDto[];
      summary: MewachoSummaryDto;
    }>('/mewacho/my'),
  getDeaconMewacho: (ethiopianYear?: number) =>
    apiRequest<{
      contributions: MewachoContributionDto[];
      ethiopianYear: number;
      monthlyChecklist: MewachoMonthlyChecklistItem[];
      summary: MewachoSummaryDto;
    }>(`/deacon/mewacho${ethiopianYear ? `?ethiopianYear=${ethiopianYear}` : ''}`),
  submitPaymentWithReceipt: async (
    payload: {
      ethiopianYear: number;
      ethiopianMonth: number;
      amountEtb: number;
      paymentMethod: MewachoPaymentMethod;
      paidAt?: string;
      transactionRef?: string;
      notes?: string;
    },
    receiptFile: File | null,
  ): Promise<{ contribution: MewachoContributionDto }> => {
    if (receiptFile) {
      const presign = await apiRequest<PresignUploadResponse>(
        '/deacon/mewacho/presign-upload',
        {
          method: 'POST',
          body: JSON.stringify({
            mimeType: receiptFile.type || 'application/octet-stream',
            fileSizeBytes: receiptFile.size,
          }),
        },
      );
      if (
        presign.mode === 'presigned' &&
        presign.uploadUrl &&
        presign.objectKey
      ) {
        await putFileToPresignedUrl(
          presign.uploadUrl,
          receiptFile,
          presign.requiredHeaders,
        );
        return apiRequest<{ contribution: MewachoContributionDto }>(
          '/deacon/mewacho',
          {
            method: 'POST',
            body: JSON.stringify({
              ...payload,
              receiptObjectKey: presign.objectKey,
            }),
          },
        );
      }
    }

    const fd = new FormData();
    fd.set('ethiopianYear', String(payload.ethiopianYear));
    fd.set('ethiopianMonth', String(payload.ethiopianMonth));
    fd.set('amountEtb', String(payload.amountEtb));
    fd.set('paymentMethod', payload.paymentMethod);
    if (payload.paidAt) fd.set('paidAt', payload.paidAt);
    if (payload.transactionRef) fd.set('transactionRef', payload.transactionRef);
    if (payload.notes) fd.set('notes', payload.notes);
    if (receiptFile) fd.set('receipt', receiptFile);
    return mewachoApi.submitPayment(fd);
  },
  submitPayment: async (formData: FormData) => {
    const headers = new Headers();
    if (accessTokenMemory) {
      headers.set('Authorization', `Bearer ${accessTokenMemory}`);
    }
    const res = await fetch('/api/deacon/mewacho', {
      method: 'POST',
      headers,
      body: formData,
      credentials: 'include',
    });
    const payload = (await res.json().catch(() => ({}))) as {
      error?: { code?: string; message?: string };
      contribution?: MewachoContributionDto;
    };
    if (!res.ok) {
      throw new ApiClientError(
        res.status,
        payload.error?.code ?? 'API_ERROR',
        payload.error?.message ?? 'Payment submission failed',
      );
    }
    return payload as { contribution: MewachoContributionDto };
  },
  fetchReceiptBlob: async (id: string, scope: 'deacon' | 'admin'): Promise<{ url: string; contentType: string }> => {
    const endpoint =
      scope === 'admin'
        ? `/admin/finance/contributions/${id}/receipt`
        : `/deacon/mewacho/${id}/receipt`;
    try {
      const signed = await apiRequest<{
        url: string | null;
        contentType?: string;
      }>(`${endpoint}?format=url`);
      if (signed.url) {
        return {
          url: signed.url,
          contentType: signed.contentType || 'image/jpeg',
        };
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status < 500) {
        throw err;
      }
    }

    const res = await fetchWithAuthRetry(`/api${endpoint}`);
    if (!res.ok) {
      throw new ApiClientError(res.status, 'RECEIPT_ERROR', 'Unable to load receipt');
    }
    const blob = await res.blob();
    return {
      url: URL.createObjectURL(blob),
      contentType: blob.type || 'image/jpeg',
    };
  },
  listAll: (filters?: {
    ethiopianYear?: number;
    ethiopianMonth?: number;
    status?: MewachoStatus;
  }) => {
    const params = new URLSearchParams();
    if (filters?.ethiopianYear)
      params.set('ethiopianYear', String(filters.ethiopianYear));
    if (filters?.ethiopianMonth)
      params.set('ethiopianMonth', String(filters.ethiopianMonth));
    if (filters?.status) params.set('status', filters.status);
    const qs = params.toString();
    return apiRequest<{ contributions: MewachoContributionDto[] }>(
      `/mewacho${qs ? `?${qs}` : ''}`,
    );
  },
  upsert: (body: {
    deaconId: string;
    ethiopianYear: number;
    ethiopianMonth: number;
    amount: number;
    currency?: string;
    status: MewachoStatus;
    receiptNumber?: string | null;
    notes?: string | null;
  }) =>
    apiRequest<{ contribution: MewachoContributionDto }>('/mewacho', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  update: (id: string, body: Record<string, unknown>) =>
    apiRequest<{ contribution: MewachoContributionDto }>(`/mewacho/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  delete: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/mewacho/${id}`, { method: 'DELETE' }),
};

export interface FinanceQueryFilters {
  ethiopianYear?: number;
  ethiopianMonth?: number;
  paymentMethod?: MewachoPaymentMethod;
  status?: MewachoStatus;
}

export interface MewachoSettingsDto {
  mewachoDueEthiopianDay: number;
  mewachoMonthlyAmountEtb: number;
  mewachoReminderEnabled: boolean;
}

export interface UnpaidMewachoMemberDto {
  id: string;
  fullName: string;
  fullNameAm: string | null;
  title?: string | null;
  titleAm?: string | null;
  role?: Role;
  email: string;
  phone: string | null;
  telegramLinked: boolean;
  telegramNotificationsEnabled: boolean;
  contributionStatus: MewachoStatus | 'UNPAID';
  daysOverdue: number;
  lastRemindedAt: string | null;
}

export interface UnpaidMewachoReportDto {
  ethiopianYear: number;
  ethiopianMonth: number;
  monthNameEn: string;
  monthNameAm: string;
  dueEthiopianDay: number;
  monthlyAmountEtb: number;
  reminderEnabled: boolean;
  daysOverdue: number;
  totalApprovedMembers: number;
  paidCount: number;
  unpaidCount: number;
  unpaidMembers: UnpaidMewachoMemberDto[];
}

export interface MewachoReminderLogDto {
  id: string;
  userId: string;
  status: NotificationDeliveryStatus;
  messagePreview: string | null;
  errorReason: string | null;
  sentAt: string | null;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    fullNameAm: string | null;
    title?: string | null;
    titleAm?: string | null;
    role?: Role;
    email: string;
  };
}

function buildFinanceQuery(filters?: FinanceQueryFilters): string {
  const params = new URLSearchParams();
  if (filters?.ethiopianYear)
    params.set('ethiopianYear', String(filters.ethiopianYear));
  if (filters?.ethiopianMonth)
    params.set('ethiopianMonth', String(filters.ethiopianMonth));
  if (filters?.paymentMethod) params.set('paymentMethod', filters.paymentMethod);
  if (filters?.status) params.set('status', filters.status);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const adminFinanceApi = {
  listMembers: () =>
    apiRequest<{
      members: Array<{
        id: string;
        fullName: string;
        fullNameAm: string | null;
        email: string;
      }>;
    }>('/admin/finance/members'),
  listContributions: (filters?: FinanceQueryFilters) =>
    apiRequest<{ contributions: MewachoContributionDto[] }>(
      `/admin/finance/contributions${buildFinanceQuery(filters)}`,
    ),
  recordContribution: (body: {
    userId: string;
    ethiopianYear: number;
    ethiopianMonth: number;
    amountEtb: number;
    paymentMethod: MewachoPaymentMethod;
    transactionRef?: string | null;
    status: 'VERIFIED' | 'PENDING_VERIFICATION' | 'REJECTED';
    paidAt?: string | null;
    notes?: string | null;
  }) =>
    apiRequest<{ contribution: MewachoContributionDto }>(
      '/admin/finance/contributions',
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    ),
  verifyContribution: (
    id: string,
    body: { action: 'VERIFY' | 'REJECT'; notes?: string | null },
  ) =>
    apiRequest<{ contribution: MewachoContributionDto }>(
      `/admin/finance/contributions/${id}/verify`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      },
    ),
  deleteContribution: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/admin/finance/contributions/${id}`, {
      method: 'DELETE',
    }),
  getReports: (filters?: FinanceQueryFilters) =>
    apiRequest<FinanceReportDto>(
      `/admin/finance/reports${buildFinanceQuery(filters)}`,
    ),
  downloadReportCsv: async (filters?: FinanceQueryFilters): Promise<void> => {
    const headers = new Headers();
    if (accessTokenMemory) {
      headers.set('Authorization', `Bearer ${accessTokenMemory}`);
    }
    const qs = buildFinanceQuery(filters);
    const res = await fetch(`/api/admin/finance/reports/export${qs}`, {
      headers,
      credentials: 'include',
    });
    if (!res.ok) {
      throw new ApiClientError(res.status, 'EXPORT_ERROR', 'Failed to export CSV');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mewacho-report${filters?.ethiopianYear ? `-${filters.ethiopianYear}` : ''}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
  getSettings: () =>
    apiRequest<{ settings: MewachoSettingsDto }>('/admin/finance/settings'),
  updateSettings: (body: MewachoSettingsDto) =>
    apiRequest<{ settings: MewachoSettingsDto }>('/admin/finance/settings', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  getUnpaid: (filters?: { ethiopianYear?: number; ethiopianMonth?: number }) => {
    const params = new URLSearchParams();
    if (filters?.ethiopianYear)
      params.set('ethiopianYear', String(filters.ethiopianYear));
    if (filters?.ethiopianMonth)
      params.set('ethiopianMonth', String(filters.ethiopianMonth));
    const qs = params.toString();
    return apiRequest<UnpaidMewachoReportDto>(
      `/admin/finance/unpaid${qs ? `?${qs}` : ''}`,
    );
  },
  sendOverdueReminders: (body: {
    ethiopianYear?: number;
    ethiopianMonth?: number;
    targetUserId?: string;
  }) =>
    apiRequest<{
      targetCount: number;
      createdInAppCount: number;
      linkedTelegramTargets: number;
      skippedUnlinkedCount: number;
      ethiopianYear: number;
      ethiopianMonth: number;
    }>('/admin/finance/reminders/send', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getReminderLogs: () =>
    apiRequest<{ logs: MewachoReminderLogDto[] }>(
      '/admin/finance/reminders/logs',
    ),
};

export const telegramApi = {
  generateLinkCode: () =>
    apiRequest<{ code: string; expiresAt: string }>('/telegram/link-code', {
      method: 'POST',
    }),
  unlink: () =>
    apiRequest<{ unlinked: boolean }>('/telegram/link', { method: 'DELETE' }),
  getNotificationLogs: () =>
    apiRequest<{ logs: NotificationLogDto[] }>('/telegram/notifications'),
};

export const adminApi = {
  getOverview: () =>
    apiRequest<{
      deaconsByStatus: Record<AccountStatus, number>;
      telegramLinkRate: number;
      telegramLinkedCount: number;
      approvedTotal: number;
      attendanceRate: number;
      upcomingZikrTera: ZikrTeraEventDto | null;
    }>('/admin/overview'),
  getDeacons: (status?: AccountStatus) =>
    apiRequest<{ deacons: AuthUserProfile[] }>(
      `/admin/deacons${status ? `?status=${status}` : ''}`,
    ),
  reviewDeacon: (
    id: string,
    body: { action: 'APPROVE' | 'REJECT' | 'SUSPEND'; role?: 'DEACON' | 'ATTENDANCE_OFFICER' | 'ADMIN' },
  ) =>
    apiRequest<{ user: AuthUserProfile }>(`/admin/deacons/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  curateDeacon: (id: string, body: Record<string, unknown>) =>
    apiRequest<{ user: AuthUserProfile }>(`/admin/deacons/${id}/curation`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteDeacon: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/admin/deacons/${id}`, {
      method: 'DELETE',
    }),
  updateSiteIdentity: (body: SiteIdentityConfig) =>
    apiRequest<{ siteIdentity: SiteIdentityConfig }>('/admin/site-identity', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  clearSiteIdentity: () =>
    apiRequest<{ cleared: boolean; siteIdentity: SiteIdentityConfig }>(
      '/admin/site-identity',
      { method: 'DELETE' },
    ),
  getAllContent: () =>
    apiRequest<{ items: PublicContentItem[] }>('/admin/content'),
  createContent: (body: Record<string, unknown>) =>
    apiRequest<{ item: PublicContentItem }>('/admin/content', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateContent: (id: string, body: Record<string, unknown>) =>
    apiRequest<{ item: PublicContentItem }>(`/admin/content/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteContent: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/admin/content/${id}`, {
      method: 'DELETE',
    }),
  getAuditLogs: (limit = 80) =>
    apiRequest<{ logs: AuditLogDto[] }>(`/admin/audit-logs?limit=${limit}`),
  getSettings: () =>
    apiRequest<{
      settings: Array<{ key: string; value: unknown; description: string | null }>;
    }>('/admin/settings'),
  updateSetting: (key: string, value: unknown, description?: string) =>
    apiRequest<{ setting: { key: string; value: unknown } }>(
      `/admin/settings/${key}`,
      {
        method: 'PUT',
        body: JSON.stringify({ value, description }),
      },
    ),
  getLibrary: () =>
    apiRequest<{ resources: LiturgicalResourceDto[] }>('/admin/library'),
  uploadLibraryFileDirectOrMultipart: async (
    metadata: {
      titleAmharic: string;
      titleEnglish: string;
      description?: string | null;
      category: LiturgicalCategory;
      isPublished: boolean;
    },
    file: File,
    onProgress?: (percent: number) => void,
  ): Promise<{ resource: LiturgicalResourceDto }> => {
    const presign = await apiRequest<PresignUploadResponse>(
      '/admin/library/presign-upload',
      {
        method: 'POST',
        body: JSON.stringify({
          mimeType: file.type || 'application/octet-stream',
          fileSizeBytes: file.size,
        }),
      },
    );

    if (
      presign.mode === 'presigned' &&
      presign.uploadUrl &&
      presign.objectKey
    ) {
      await putFileToPresignedUrl(
        presign.uploadUrl,
        file,
        presign.requiredHeaders,
        onProgress,
      );
      return apiRequest<{ resource: LiturgicalResourceDto }>('/admin/library', {
        method: 'POST',
        body: JSON.stringify({
          ...metadata,
          objectKey: presign.objectKey,
        }),
      });
    }

    const formData = new FormData();
    formData.append('titleAmharic', metadata.titleAmharic);
    formData.append('titleEnglish', metadata.titleEnglish);
    formData.append('category', metadata.category);
    if (metadata.description) {
      formData.append('description', metadata.description);
    }
    formData.append('isPublished', String(metadata.isPublished));
    formData.append('file', file);
    return adminApi.uploadLibraryResource(formData, onProgress);
  },
  uploadLibraryResource: (
    formData: FormData,
    onProgress?: (percent: number) => void,
  ): Promise<{ resource: LiturgicalResourceDto }> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/admin/library');
      xhr.withCredentials = true;
      if (accessTokenMemory) {
        xhr.setRequestHeader('Authorization', `Bearer ${accessTokenMemory}`);
      }
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && onProgress) {
          onProgress(Math.round((ev.loaded / ev.total) * 100));
        }
      };
      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}') as {
            resource?: LiturgicalResourceDto;
            error?: { code?: string; message?: string };
          };
          if (xhr.status >= 200 && xhr.status < 300 && parsed.resource) {
            resolve({ resource: parsed.resource });
          } else {
            reject(
              new ApiClientError(
                xhr.status,
                parsed.error?.code ?? 'UPLOAD_FAILED',
                parsed.error?.message ?? 'Upload failed',
              ),
            );
          }
        } catch {
          reject(new ApiClientError(xhr.status, 'UPLOAD_FAILED', 'Upload failed'));
        }
      };
      xhr.onerror = () => {
        reject(new ApiClientError(0, 'NETWORK_ERROR', 'Network error during upload'));
      };
      xhr.send(formData);
    }),
  createLibraryLink: (body: {
    titleAmharic: string;
    titleEnglish: string;
    description?: string | null;
    category: LiturgicalCategory;
    externalUrl: string;
    isPublished: boolean;
  }) =>
    apiRequest<{ resource: LiturgicalResourceDto }>('/admin/library', {
      method: 'POST',
      body: JSON.stringify({ ...body, mediaType: 'EXTERNAL_LINK' }),
    }),
  updateLibraryResource: (
    id: string,
    body: Partial<{
      titleAmharic: string;
      titleEnglish: string;
      description: string | null;
      category: LiturgicalCategory;
      isPublished: boolean;
    }>,
  ) =>
    apiRequest<{ resource: LiturgicalResourceDto }>(`/admin/library/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteLibraryResource: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/admin/library/${id}`, {
      method: 'DELETE',
    }),
  getDailyLiturgical: (month?: number) =>
    apiRequest<{ readings: DailyLiturgicalReadingDto[] }>(
      `/admin/daily-liturgical${month ? `?month=${month}` : ''}`,
    ),
  saveDailyLiturgical: (body: {
    ethiopianMonth: number;
    ethiopianDay: number;
    ethiopianYear?: number | null;
    metasebiyaAmharic: string;
    misbakGeEz: string;
    misbakAmharic: string;
    synaxariumTitle: string;
    synaxariumSummary: string;
  }) =>
    apiRequest<{ reading: DailyLiturgicalReadingDto }>('/admin/daily-liturgical', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteDailyLiturgical: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/admin/daily-liturgical/${id}`, {
      method: 'DELETE',
    }),
  sendTestNotification: (body: {
    targetUserId?: string;
    titleEn?: string;
    titleAm?: string;
    bodyEn?: string;
    bodyAm?: string;
  }) =>
    apiRequest<{
      createdInAppCount: number;
      linkedTelegramTargets: number;
      skippedUnlinkedCount: number;
    }>('/admin/notifications/test', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getCommittee: (filters?: {
    ethiopianYear?: number;
    committeeRole?: YearlyCommitteeRole;
    status?: YearlyCommitteeStatus;
  }) => {
    const params = new URLSearchParams();
    if (filters?.ethiopianYear)
      params.set('ethiopianYear', String(filters.ethiopianYear));
    if (filters?.committeeRole)
      params.set('committeeRole', filters.committeeRole);
    if (filters?.status) params.set('status', filters.status);
    const qs = params.toString();
    return apiRequest<{ assignments: YearlyCommitteeAssignmentDto[] }>(
      `/admin/committee${qs ? `?${qs}` : ''}`,
    );
  },
  assignCommittee: (body: {
    userId: string;
    ethiopianYear: number;
    committeeRole: YearlyCommitteeRole;
    notes?: string | null;
  }) =>
    apiRequest<{ assignment: YearlyCommitteeAssignmentDto }>(
      '/admin/committee',
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    ),
  updateCommitteeStatus: (
    id: string,
    body: { status: YearlyCommitteeStatus; notes?: string | null },
  ) =>
    apiRequest<{ assignment: YearlyCommitteeAssignmentDto }>(
      `/admin/committee/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      },
    ),
};

import crypto from 'node:crypto';
import type { DeaconDisplayInfo, ZikrTeraDispatchEventInfo } from '../messages/amharic.js';

export interface BackendClientConfig {
  baseUrl: string;
  apiKey: string;
  hmacSecret: string;
}

export class BackendApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function signInternalRequest(params: {
  timestamp: string;
  method: string;
  originalUrl: string;
  rawBody: string;
  hmacSecret: string;
}): string {
  const payload = `${params.timestamp}.${params.method.toUpperCase()}.${params.originalUrl}.${params.rawBody}`;
  return crypto
    .createHmac('sha256', params.hmacSecret)
    .update(payload)
    .digest('hex');
}

export interface LinkAccountResponse {
  linked: boolean;
  user: {
    id: string;
    fullName: string;
    fullNameAm: string | null;
    title?: string | null;
    titleAm?: string | null;
    role: string;
    status: string;
  };
}

export interface BotMeResponse {
  linked: boolean;
  authorized: boolean;
  user: {
    id: string;
    fullName: string;
    fullNameAm: string | null;
    title?: string | null;
    titleAm?: string | null;
    role: string;
    status: string;
    telegramNotificationsEnabled: boolean;
  } | null;
}

export interface BotUpcomingZikrResponse {
  authorized: boolean;
  reason?: string;
  upcoming:
    | (ZikrTeraDispatchEventInfo & {
        assignments: Array<{ deacon: DeaconDisplayInfo }>;
        isCurrentUserAssigned: boolean;
        coServants: DeaconDisplayInfo[];
      })
    | null;
}

export interface PendingDispatchItem {
  userId: string;
  chatId: string;
  zikrTeraId?: string | null;
  type:
    | 'ZIKR_TERA_ASSIGNMENT'
    | 'ZIKR_TERA_ANNOUNCEMENT'
    | 'ZIKR_TERA_REMINDER'
    | 'SYSTEM';
  reminderDaysBefore?: number;
  event?: ZikrTeraDispatchEventInfo;
  assignedDeacons?: DeaconDisplayInfo[];
  customMessageAm?: string;
  testTag?: string;
}

export interface DispatchReportItem {
  userId: string;
  zikrTeraId?: string | null;
  type:
    | 'ZIKR_TERA_ASSIGNMENT'
    | 'ZIKR_TERA_ANNOUNCEMENT'
    | 'ZIKR_TERA_REMINDER'
    | 'SYSTEM';
  status: 'SENT' | 'FAILED' | 'SKIPPED_UNLINKED';
  messagePreview?: string;
  errorReason?: string | null;
}

export class BackendInternalClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly hmacSecret: string;

  constructor(config: BackendClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.apiKey = config.apiKey;
    this.hmacSecret = config.hmacSecret;
  }

  private async request<T>(
    method: 'GET' | 'POST',
    subPath: string,
    body?: unknown,
  ): Promise<T> {
    const fullUrl = new URL(`${this.baseUrl}${subPath}`);
    const originalUrl = `${fullUrl.pathname}${fullUrl.search}`;
    const rawBody = body !== undefined ? JSON.stringify(body) : '';
    const timestamp = String(Date.now());
    const signature = signInternalRequest({
      timestamp,
      method,
      originalUrl,
      rawBody,
      hmacSecret: this.hmacSecret,
    });

    const response = await fetch(fullUrl.toString(), {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-internal-api-key': this.apiKey,
        'x-timestamp': timestamp,
        'x-signature': signature,
      },
      ...(rawBody ? { body: rawBody } : {}),
    });

    const data = (await response.json().catch(() => ({}))) as {
      error?: { code?: string; message?: string };
    } & T;

    if (!response.ok) {
      throw new BackendApiError(
        response.status,
        data.error?.code ?? 'API_ERROR',
        data.error?.message ?? 'Backend internal API error',
      );
    }

    return data;
  }

  async linkAccount(input: {
    code: string;
    telegramUserId: string;
    chatId: string;
  }): Promise<LinkAccountResponse> {
    return this.request<LinkAccountResponse>('POST', '/link', input);
  }

  async getMe(telegramUserId: string): Promise<BotMeResponse> {
    return this.request<BotMeResponse>('GET', `/me/${telegramUserId}`);
  }

  async getUpcomingZikrTera(
    telegramUserId: string,
  ): Promise<BotUpcomingZikrResponse> {
    return this.request<BotUpcomingZikrResponse>(
      'GET',
      `/zikr-tera/upcoming/${telegramUserId}`,
    );
  }

  async getPendingDispatches(): Promise<{ dispatches: PendingDispatchItem[] }> {
    return this.request<{ dispatches: PendingDispatchItem[] }>(
      'GET',
      '/dispatches',
    );
  }

  async reportDispatches(reports: DispatchReportItem[]): Promise<void> {
    if (reports.length === 0) return;
    await this.request('POST', '/dispatches/report', { reports });
  }
}

import { MAHBERE_BRANDING } from '@mahbere/shared';
import type { Bot } from 'grammy';
import type {
  BackendInternalClient,
  DispatchReportItem,
  PendingDispatchItem,
} from '../client/backendClient.js';
import {
  formatAnnouncementMessageAm,
  formatAssignmentMessageAm,
  formatReminderMessageAm,
} from '../messages/amharic.js';

export function buildDispatchMessageAm(item: PendingDispatchItem): {
  text: string;
  preview: string;
} {
  if (item.type === 'SYSTEM') {
    const text =
      item.customMessageAm?.trim() ||
      `የሙከራ መልእክት — ${MAHBERE_BRANDING.fullNameAm}።`;
    const tag = item.testTag ? `${item.testTag} ` : '';
    return { text, preview: `${tag}${text}`.slice(0, 140) };
  }

  if (item.type === 'ZIKR_TERA_ASSIGNMENT') {
    const text = formatAssignmentMessageAm({
      recipientId: item.userId,
      event: item.event!,
      assignedDeacons: item.assignedDeacons ?? [],
    });
    return { text, preview: text.slice(0, 120) };
  }

  if (item.type === 'ZIKR_TERA_REMINDER') {
    const days = item.reminderDaysBefore ?? 1;
    const text = formatReminderMessageAm({
      daysBefore: days,
      event: item.event!,
      assignedDeacons: item.assignedDeacons ?? [],
    });
    return { text, preview: `[D-${days}] ${text.slice(0, 100)}` };
  }

  const text = formatAnnouncementMessageAm({
    event: item.event!,
    assignedDeacons: item.assignedDeacons ?? [],
  });
  return { text, preview: text.slice(0, 120) };
}

export type TelegramDispatchClient = Pick<
  BackendInternalClient,
  'getPendingDispatches' | 'reportDispatches'
>;

export async function runDispatchCycle(
  bot: Bot,
  client: TelegramDispatchClient,
): Promise<number> {
  const { dispatches } = await client.getPendingDispatches();
  if (dispatches.length === 0) return 0;

  const reports: DispatchReportItem[] = [];

  for (const item of dispatches) {
    const { text, preview } = buildDispatchMessageAm(item);
    try {
      await bot.api.sendMessage(item.chatId, text);
      reports.push({
        userId: item.userId,
        zikrTeraId: item.zikrTeraId,
        type: item.type,
        status: 'SENT',
        messagePreview: preview,
      });
    } catch (error) {
      reports.push({
        userId: item.userId,
        zikrTeraId: item.zikrTeraId,
        type: item.type,
        status: 'FAILED',
        messagePreview: preview,
        errorReason:
          error instanceof Error
            ? error.message.slice(0, 450)
            : 'Unknown Telegram send failure',
      });
    }
  }

  await client.reportDispatches(reports);
  return reports.length;
}

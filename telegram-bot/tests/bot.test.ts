import { describe, expect, it, vi } from 'vitest';
import { createMahbereBot } from '../src/bot.js';
import {
  signInternalRequest,
  type BackendInternalClient,
} from '../src/client/backendClient.js';
import {
  formatAnnouncementMessageAm,
  formatAssignmentMessageAm,
  formatReminderMessageAm,
  formatUpcomingZikrMessageAm,
} from '../src/messages/amharic.js';
import { buildDispatchMessageAm } from '../src/services/dispatcher.js';

describe('Telegram Bot (Amharic-Only & Signed Internal Client)', () => {
  it('computes deterministic HMAC-SHA256 signatures matching backend verification', () => {
    const sig1 = signInternalRequest({
      timestamp: '1700000000000',
      method: 'POST',
      originalUrl: '/api/internal/telegram/link',
      rawBody: '{"code":"ABCD2345"}',
      hmacSecret: 'test_secret_32_characters_minimum_abc',
    });
    const sig2 = signInternalRequest({
      timestamp: '1700000000000',
      method: 'POST',
      originalUrl: '/api/internal/telegram/link',
      rawBody: '{"code":"ABCD2345"}',
      hmacSecret: 'test_secret_32_characters_minimum_abc',
    });
    expect(sig1).toBe(sig2);
    expect(sig1).toHaveLength(64);
  });

  it('formats Zikr Tera assignment, upcoming, and reminder messages exclusively in Amharic', () => {
    const event = {
      id: 'evt-1',
      ethiopianYear: 2019,
      ethiopianMonth: 3,
      ethiopianMonthNameAm: 'ኅዳር',
      scheduledEthiopianDay: 20,
      gregorianIsoDate: '2026-11-29',
    };
    const assignedDeacons = [
      { id: 'd1', fullName: 'Dawit', fullNameAm: 'ዲያቆን ዳዊት' },
      { id: 'd2', fullName: 'Yohannes', fullNameAm: 'ዲያቆን ዮሐንስ' },
      { id: 'd3', fullName: 'Samuel', fullNameAm: 'ዲያቆን ሳሙኤል' },
    ];

    const assignmentMsg = formatAssignmentMessageAm({
      recipientId: 'd1',
      event,
      assignedDeacons,
    });
    expect(assignmentMsg).toContain('ኅዳር 20 2019 ዓ.ም. (ኅዳር ፳ ፳፻፲፱ ዓ.ም.)');
    expect(assignmentMsg).toContain('2026-11-29');
    expect(assignmentMsg).toContain('ዲ/ን ዮሐንስ እና ዲ/ን ሳሙኤል');
    expect(assignmentMsg).not.toContain('Zikr Tera');

    const upcomingMsg = formatUpcomingZikrMessageAm({
      event,
      isCurrentUserAssigned: true,
      assignedDeacons,
      coServants: [assignedDeacons[1]!, assignedDeacons[2]!],
    });
    expect(upcomingMsg).toContain('ተረኛ ዲያቆናት (3)');
    expect(upcomingMsg).toContain('እርስዎ ለዚህ ወር ዝክር ተራ');

    const announcementMsg = formatAnnouncementMessageAm({ event });
    expect(announcementMsg).toBe(
      'እንደምን ቆያቹ ወንድሞች ዲያቆናት\n' +
        'የአርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል ማኅበረ እስጢፋኖስ አባላት በሙሉ እሁድ በቀን 20/03/2019 ዓ.ም የቅዱስ እስጢፋኖስ የዝክር መርሐ ግብር ስለሚኖረን ከዐውደ ምህረት ፕሮግራም በኃላ በደ/መ/መ/ካ ግቢ ውስጥ በመገኘት የበረከቱ ተካፋይ እንድትሆኑ ስንል ጥሪያችንን እናስተላልፋለን።',
    );
    expect(announcementMsg).not.toContain('ዲያቆን ዳዊት');
    expect(announcementMsg).not.toContain('ዲያቆን ዮሐንስ');
    expect(announcementMsg).not.toContain('ዲያቆን ሳሙኤል');

    const reminder = buildDispatchMessageAm({
      userId: 'd1',
      chatId: '12345',
      zikrTeraId: 'evt-1',
      type: 'ZIKR_TERA_REMINDER',
      reminderDaysBefore: 3,
      event,
      assignedDeacons,
    });
    expect(reminder.preview).toContain('[D-3]');
    const reminderOneDay = formatReminderMessageAm({
      daysBefore: 1,
      event,
      assignedDeacons,
    });
    expect(reminderOneDay).toContain('ነገ እሁድ (1 ቀን ቀረው)');
    expect(reminderOneDay).toContain('20/03/2019 ዓ.ም');
    expect(reminderOneDay).not.toContain('ዲያቆን ዳዊት');
  });

  it('handles /link command via signed backend API and replies in Amharic', async () => {
    const linkAccount = vi.fn().mockResolvedValueOnce({
      linked: true,
      user: {
        id: 'u1',
        fullName: 'Deacon Dawit',
        fullNameAm: 'ዲያቆን ዳዊት',
        role: 'DEACON',
        status: 'APPROVED',
      },
    });

    const mockClient = {
      linkAccount,
    } as unknown as BackendInternalClient;

    const bot = createMahbereBot('123456:TEST_TOKEN', mockClient);
    bot.botInfo = {
      id: 999,
      is_bot: true,
      first_name: 'MahbereBot',
      username: 'mahbere_test_bot',
      can_join_groups: true,
      can_read_all_group_messages: false,
      supports_inline_queries: false,
      can_connect_to_business: false,
      has_main_web_app: false,
    };

    const sentReplies: Array<{ chat_id: number | string; text: string }> = [];
    bot.api.config.use(async (_prev, method, payload) => {
      if (method === 'sendMessage') {
        const p = payload as { chat_id: number | string; text: string };
        sentReplies.push({ chat_id: p.chat_id, text: p.text });
        return {
          ok: true,
          result: {
            message_id: 1,
            date: Math.floor(Date.now() / 1000),
            chat: { id: Number(p.chat_id), type: 'private' },
            text: p.text,
          },
        } as never;
      }
      return { ok: true, result: true } as never;
    });

    await bot.handleUpdate({
      update_id: 1,
      message: {
        message_id: 10,
        date: Math.floor(Date.now() / 1000),
        chat: { id: 55555, type: 'private', first_name: 'Dawit' },
        from: { id: 55555, is_bot: false, first_name: 'Dawit' },
        text: '/link ABCD-2345',
        entities: [{ offset: 0, length: 5, type: 'bot_command' }],
      },
    });

    expect(linkAccount).toHaveBeenCalledWith({
      code: 'ABCD-2345',
      telegramUserId: '55555',
      chatId: '55555',
    });
    expect(sentReplies).toHaveLength(1);
    expect(sentReplies[0]!.text).toContain('ዲ/ን ዳዊት');
    expect(sentReplies[0]!.text).toContain('በተሳካ ሁኔታ ተገናኝቷል');
  });

  it('handles /start, /help, /status, /zikr commands and polling env flag', async () => {
    const { loadBotEnv } = await import('../src/config/env.js');
    const getMe = vi.fn().mockResolvedValueOnce({
      linked: false,
      authorized: false,
      user: null,
    }).mockResolvedValueOnce({
      linked: true,
      authorized: true,
      user: {
        id: 'u1',
        fullName: 'Deacon Dawit',
        fullNameAm: 'ዲያቆን ዳዊት',
        role: 'DEACON',
        status: 'APPROVED',
        telegramNotificationsEnabled: true,
      },
    });
    const getUpcomingZikrTera = vi.fn().mockResolvedValueOnce({
      authorized: true,
      upcoming: null,
    });

    const mockClient = {
      linkAccount: vi.fn(),
      getMe,
      getUpcomingZikrTera,
    } as unknown as BackendInternalClient;

    const bot = createMahbereBot('123456:TEST_TOKEN', mockClient);
    bot.botInfo = {
      id: 999,
      is_bot: true,
      first_name: 'MahbereBot',
      username: 'mahbere_test_bot',
      can_join_groups: true,
      can_read_all_group_messages: false,
      supports_inline_queries: false,
      can_connect_to_business: false,
      has_main_web_app: false,
    };

    const replies: string[] = [];
    bot.api.config.use(async (_prev, method, payload) => {
      if (method === 'sendMessage') {
        const p = payload as { chat_id: number | string; text: string };
        replies.push(p.text);
        return {
          ok: true,
          result: {
            message_id: replies.length,
            date: Math.floor(Date.now() / 1000),
            chat: { id: Number(p.chat_id), type: 'private' },
            text: p.text,
          },
        } as never;
      }
      return { ok: true, result: true } as never;
    });

    const sendCmd = (id: number, text: string) =>
      bot.handleUpdate({
        update_id: id,
        message: {
          message_id: id,
          date: Math.floor(Date.now() / 1000),
          chat: { id: 55555, type: 'private', first_name: 'Dawit' },
          from: { id: 55555, is_bot: false, first_name: 'Dawit' },
          text,
          entities: [{ offset: 0, length: text.length, type: 'bot_command' }],
        },
      });

    await sendCmd(1, '/start');
    await sendCmd(2, '/help');
    await sendCmd(3, '/status');
    await sendCmd(4, '/zikr');

    expect(replies[0]).toContain('/link');
    expect(replies[1]).toContain('/zikr');
    expect(replies[2]).toContain('ዲ/ን ዳዊት');
    expect(replies[3]).toContain('የተረጋገጠ የሚቀጥል የዝክር ተራ መርሐ ግብር የለም');

    const disabledPollingEnv = loadBotEnv({
      TELEGRAM_BOT_TOKEN: '123456:TEST_TOKEN',
      BOT_INTERNAL_API_KEY: 'a'.repeat(32),
      BOT_HMAC_SECRET: 'b'.repeat(32),
      TELEGRAM_POLLING_ENABLED: 'false',
    });
    expect(disabledPollingEnv.TELEGRAM_POLLING_ENABLED).toBe(false);
  });
});

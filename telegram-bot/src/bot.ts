import { Bot, type Context } from 'grammy';
import { formatDeaconName } from '@mahbere/shared';
import {
  BackendApiError,
  type BackendInternalClient,
} from './client/backendClient.js';
import {
  AMHARIC_MESSAGES,
  formatUpcomingZikrMessageAm,
} from './messages/amharic.js';

const LINK_CODE_PATTERN = /^[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}$/;

function displayName(user: {
  fullName: string;
  fullNameAm: string | null;
  title?: string | null;
  titleAm?: string | null;
  role?: string | null;
}): string {
  return formatDeaconName(user.fullName, user.fullNameAm, {
    title: user.title,
    titleAm: user.titleAm,
    role: user.role,
    lang: 'am',
  });
}

export type TelegramBotBackendClient = Pick<
  BackendInternalClient,
  'linkAccount' | 'getMe' | 'getUpcomingZikrTera'
>;

async function handleLinkFlow(
  ctx: Context,
  client: TelegramBotBackendClient,
  rawCode: string,
): Promise<void> {
  if (!ctx.from || !ctx.chat) return;
  const code = rawCode.trim();
  if (!code) {
    await ctx.reply(AMHARIC_MESSAGES.linkMissingCode);
    return;
  }

  try {
    const result = await client.linkAccount({
      code,
      telegramUserId: String(ctx.from.id),
      chatId: String(ctx.chat.id),
    });
    await ctx.reply(AMHARIC_MESSAGES.linkSuccess(displayName(result.user)));
  } catch (error) {
    if (error instanceof BackendApiError) {
      if (error.status === 400) {
        await ctx.reply(AMHARIC_MESSAGES.linkInvalidOrExpired);
        return;
      }
      if (error.status === 403) {
        await ctx.reply(AMHARIC_MESSAGES.linkNotApproved);
        return;
      }
      if (error.status === 409) {
        await ctx.reply(AMHARIC_MESSAGES.linkConflict);
        return;
      }
    }
    await ctx.reply(AMHARIC_MESSAGES.genericError);
  }
}

export function createMahbereBot(
  token: string,
  client: TelegramBotBackendClient,
): Bot {
  const bot = new Bot(token);

  bot.command('start', async (ctx) => {
    if (!ctx.from) return;
    try {
      const payload = typeof ctx.match === 'string' ? ctx.match.trim() : '';
      if (payload && LINK_CODE_PATTERN.test(payload)) {
        await handleLinkFlow(ctx, client, payload);
        return;
      }

      const me = await client.getMe(String(ctx.from.id));
      if (!me.linked) {
        await ctx.reply(AMHARIC_MESSAGES.welcomeUnlinked);
        return;
      }
      if (!me.authorized || !me.user) {
        await ctx.reply(AMHARIC_MESSAGES.welcomePendingOrBlocked);
        return;
      }
      await ctx.reply(AMHARIC_MESSAGES.welcomeLinked(displayName(me.user)));
    } catch {
      await ctx.reply(AMHARIC_MESSAGES.genericError);
    }
  });

  bot.command('help', async (ctx) => {
    await ctx.reply(AMHARIC_MESSAGES.help);
  });

  bot.command('link', async (ctx) => {
    const rawCode = typeof ctx.match === 'string' ? ctx.match.trim() : '';
    await handleLinkFlow(ctx, client, rawCode);
  });

  bot.command('status', async (ctx) => {
    if (!ctx.from) return;
    try {
      const me = await client.getMe(String(ctx.from.id));
      if (!me.linked) {
        await ctx.reply(AMHARIC_MESSAGES.accessDeniedUnlinked);
        return;
      }
      if (!me.authorized || !me.user) {
        await ctx.reply(AMHARIC_MESSAGES.accessDeniedNotApproved);
        return;
      }
      await ctx.reply(AMHARIC_MESSAGES.statusApproved(displayName(me.user)));
    } catch {
      await ctx.reply(AMHARIC_MESSAGES.genericError);
    }
  });

  bot.command('zikr', async (ctx) => {
    if (!ctx.from) return;
    try {
      const result = await client.getUpcomingZikrTera(String(ctx.from.id));
      if (!result.authorized) {
        if (result.reason === 'UNLINKED') {
          await ctx.reply(AMHARIC_MESSAGES.accessDeniedUnlinked);
        } else {
          await ctx.reply(AMHARIC_MESSAGES.accessDeniedNotApproved);
        }
        return;
      }

      if (!result.upcoming) {
        await ctx.reply(AMHARIC_MESSAGES.noUpcomingZikrTera);
        return;
      }

      const message = formatUpcomingZikrMessageAm({
        event: result.upcoming,
        isCurrentUserAssigned: result.upcoming.isCurrentUserAssigned,
        assignedDeacons: result.upcoming.assignments.map((a) => a.deacon),
        coServants: result.upcoming.coServants,
      });
      await ctx.reply(message);
    } catch {
      await ctx.reply(AMHARIC_MESSAGES.genericError);
    }
  });

  bot.on('message:text', async (ctx) => {
    const text = ctx.message.text.trim();
    if (text.startsWith('/')) {
      await ctx.reply(AMHARIC_MESSAGES.unknownCommand);
      return;
    }
    if (LINK_CODE_PATTERN.test(text)) {
      await handleLinkFlow(ctx, client, text);
      return;
    }
    await ctx.reply(AMHARIC_MESSAGES.unknownCommand);
  });

  bot.catch((err) => {
    console.error('Telegram bot error:', err.error);
  });

  return bot;
}

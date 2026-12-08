import {
  BackendApiError,
  createMahbereBot,
  type Bot,
  type TelegramBotBackendClient,
  type TelegramUpdate,
} from '@mahbere/telegram-bot';
import { z } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../lib/errors.js';
import {
  getTelegramBotMemberStatus,
  getUpcomingZikrTeraForTelegramUser,
  verifyAndLinkTelegramAccount,
} from './telegram.service.js';

export const TelegramWebhookUpdateSchema = z
  .object({
    update_id: z.number().int().positive(),
  })
  .passthrough();

export type ValidatedTelegramUpdate = z.infer<typeof TelegramWebhookUpdateSchema>;

const DEDUPE_TTL_MS = 10 * 60 * 1000;
const MAX_DEDUPE_ENTRIES = 10_000;

interface DedupeEntry {
  status: 'processing' | 'done';
  expiresAt: number;
}

const processedUpdates = new Map<number, DedupeEntry>();

type BotTestConfigurator = (bot: Bot) => void | Promise<void>;

let cachedToken: string | null = null;
let cachedBotPromise: Promise<Bot> | null = null;
let testBotConfigurator: BotTestConfigurator | null = null;

function pruneExpiredUpdates(now: number): void {
  for (const [key, entry] of processedUpdates.entries()) {
    if (entry.expiresAt <= now) {
      processedUpdates.delete(key);
    }
  }
  while (processedUpdates.size >= MAX_DEDUPE_ENTRIES) {
    const oldestKey = processedUpdates.keys().next().value;
    if (oldestKey === undefined) break;
    processedUpdates.delete(oldestKey);
  }
}

export const inProcessTelegramBotClient: TelegramBotBackendClient = {
  async linkAccount(input) {
    try {
      return await verifyAndLinkTelegramAccount(input);
    } catch (error) {
      if (error instanceof AppError) {
        throw new BackendApiError(error.statusCode, error.code, error.message);
      }
      throw error;
    }
  },
  async getMe(telegramUserId) {
    return getTelegramBotMemberStatus(telegramUserId);
  },
  async getUpcomingZikrTera(telegramUserId) {
    return getUpcomingZikrTeraForTelegramUser(telegramUserId);
  },
};

function resolveTelegramBotToken(): string {
  const token = (
    process.env.TELEGRAM_BOT_TOKEN ??
    env.TELEGRAM_BOT_TOKEN ??
    ''
  ).trim();
  if (!token) {
    throw new AppError(
      503,
      'TELEGRAM_BOT_UNCONFIGURED',
      'TELEGRAM_BOT_TOKEN is not configured on the backend server',
    );
  }
  return token;
}

export async function getConfiguredTelegramBot(): Promise<Bot> {
  const token = resolveTelegramBotToken();
  if (cachedBotPromise && cachedToken === token) {
    return cachedBotPromise;
  }

  cachedToken = token;
  const initPromise = (async () => {
    const bot = createMahbereBot(token, inProcessTelegramBotClient);
    if (testBotConfigurator) {
      await testBotConfigurator(bot);
    } else {
      await bot.init();
    }
    return bot;
  })().catch((err) => {
    if (cachedBotPromise === initPromise) {
      cachedBotPromise = null;
      cachedToken = null;
    }
    throw err;
  });

  cachedBotPromise = initPromise;
  return initPromise;
}

export function setTelegramWebhookBotConfiguratorForTests(
  configurator: BotTestConfigurator | null,
): void {
  testBotConfigurator = configurator;
  cachedBotPromise = null;
  cachedToken = null;
}

export function resetTelegramWebhookStateForTests(): void {
  processedUpdates.clear();
  cachedBotPromise = null;
  cachedToken = null;
  testBotConfigurator = null;
}

export async function processTelegramWebhookUpdate(
  update: ValidatedTelegramUpdate,
): Promise<{ ok: true; status: 'processed' | 'duplicate'; updateId: number }> {
  const bot = await getConfiguredTelegramBot();
  const now = Date.now();
  pruneExpiredUpdates(now);

  const existing = processedUpdates.get(update.update_id);
  if (existing && existing.expiresAt > now) {
    return {
      ok: true,
      status: 'duplicate',
      updateId: update.update_id,
    };
  }

  processedUpdates.set(update.update_id, {
    status: 'processing',
    expiresAt: now + DEDUPE_TTL_MS,
  });

  try {
    await bot.handleUpdate(update as unknown as TelegramUpdate);
    processedUpdates.set(update.update_id, {
      status: 'done',
      expiresAt: Date.now() + DEDUPE_TTL_MS,
    });
    return {
      ok: true,
      status: 'processed',
      updateId: update.update_id,
    };
  } catch (error) {
    processedUpdates.delete(update.update_id);
    throw error;
  }
}

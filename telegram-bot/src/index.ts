import { MAHBERE_BRANDING } from '@mahbere/shared';
import { loadBotEnv } from './config/env.js';
import { BackendInternalClient } from './client/backendClient.js';
import { createMahbereBot } from './bot.js';
import { runDispatchCycle } from './services/dispatcher.js';

const env = loadBotEnv();

const client = new BackendInternalClient({
  baseUrl: env.BACKEND_API_BASE_URL,
  apiKey: env.BOT_INTERNAL_API_KEY,
  hmacSecret: env.BOT_HMAC_SECRET,
});

const bot = createMahbereBot(env.TELEGRAM_BOT_TOKEN, client);

let isPollingDispatches = false;
const timer = setInterval(async () => {
  if (isPollingDispatches) return;
  isPollingDispatches = true;
  try {
    const processed = await runDispatchCycle(bot, client);
    if (processed > 0) {
      console.log(`Processed ${processed} Telegram notification dispatch(es).`);
    }
  } catch (error) {
    console.error('Dispatch polling cycle failed:', error);
  } finally {
    isPollingDispatches = false;
  }
}, env.DISPATCH_POLL_INTERVAL_MS);

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}. Stopping Telegram bot...`);
  clearInterval(timer);
  if (env.TELEGRAM_POLLING_ENABLED) {
    await bot.stop();
  }
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

if (env.TELEGRAM_POLLING_ENABLED) {
  console.log(`Starting ${MAHBERE_BRANDING.fullNameEn} Amharic Telegram Bot (long polling)...`);
  bot.start();
} else {
  console.log(
    `${MAHBERE_BRANDING.fullNameEn} Telegram polling is disabled (TELEGRAM_POLLING_ENABLED=false); dispatch loop remains active.`,
  );
}

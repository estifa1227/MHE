import 'dotenv/config';
import { z } from 'zod';

const BotEnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  TELEGRAM_BOT_TOKEN: z.string().min(10, 'TELEGRAM_BOT_TOKEN is required'),
  BACKEND_API_BASE_URL: z
    .string()
    .url()
    .default('http://localhost:4000/api/internal/telegram'),
  BOT_INTERNAL_API_KEY: z
    .string()
    .min(32, 'BOT_INTERNAL_API_KEY must be at least 32 characters'),
  BOT_HMAC_SECRET: z
    .string()
    .min(32, 'BOT_HMAC_SECRET must be at least 32 characters'),
  DISPATCH_POLL_INTERVAL_MS: z.coerce
    .number()
    .int()
    .min(5000)
    .max(3_600_000)
    .default(60_000),
  TELEGRAM_POLLING_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
});

export type BotEnv = z.infer<typeof BotEnvSchema>;

export function loadBotEnv(source: NodeJS.ProcessEnv = process.env): BotEnv {
  const parsed = BotEnvSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid Telegram bot environment configuration: ${details}`);
  }
  return parsed.data;
}

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

// Support Neon CLI `.env.local` at repo root when running outside test mode
// without overriding explicit process env or `website/backend/.env`.
if (process.env.NODE_ENV !== 'test') {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const rootEnvLocal = path.resolve(__dirname, '../../../../.env.local');
  if (fs.existsSync(rootEnvLocal)) {
    dotenv.config({ path: rootEnvLocal, override: false });
  }
}

const OriginListSchema = z
  .string()
  .default('http://localhost:5173')
  .refine(
    (value) => {
      const origins = value
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean);
      return (
        origins.length > 0 &&
        origins.every((o) => z.string().url().safeParse(o).success)
      );
    },
    { message: 'FRONTEND_ORIGIN must be a valid URL or comma-separated URLs' },
  );

export const PresignUploadExpiresSchema = z.coerce
  .number()
  .int()
  .min(60)
  .max(3600)
  .default(900);

export const PresignDownloadExpiresSchema = z.coerce
  .number()
  .int()
  .min(60)
  .max(86400)
  .default(3600);

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  HOST: z.string().trim().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  FRONTEND_ORIGIN: OriginListSchema,
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_URL_UNPOOLED: z.string().min(1).optional(),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().min(1).default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().min(1).default('7d'),
  BOT_INTERNAL_API_KEY: z
    .string()
    .min(32, 'BOT_INTERNAL_API_KEY must be at least 32 characters'),
  BOT_HMAC_SECRET: z
    .string()
    .min(32, 'BOT_HMAC_SECRET must be at least 32 characters'),
  TELEGRAM_BOT_TOKEN: z
    .string()
    .trim()
    .min(10, 'TELEGRAM_BOT_TOKEN must be at least 10 characters when set')
    .optional(),
  ENABLE_IN_PROCESS_SCHEDULER: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  B2_ENDPOINT: z.string().url().optional(),
  B2_REGION: z.string().trim().min(1).optional(),
  B2_BUCKET_NAME: z.string().trim().min(1).optional(),
  B2_KEY_ID: z.string().trim().min(1).optional(),
  B2_APPLICATION_KEY: z.string().trim().min(1).optional(),
  B2_PRESIGN_UPLOAD_EXPIRES_SECONDS: PresignUploadExpiresSchema,
  B2_PRESIGN_DOWNLOAD_EXPIRES_SECONDS: PresignDownloadExpiresSchema,
}).superRefine((data, ctx) => {
  const b2Fields = [
    ['B2_ENDPOINT', data.B2_ENDPOINT],
    ['B2_REGION', data.B2_REGION],
    ['B2_BUCKET_NAME', data.B2_BUCKET_NAME],
    ['B2_KEY_ID', data.B2_KEY_ID],
    ['B2_APPLICATION_KEY', data.B2_APPLICATION_KEY],
  ] as const;
  const providedCount = b2Fields.filter(([, v]) => Boolean(v)).length;
  if (providedCount > 0 && providedCount < b2Fields.length) {
    for (const [key, val] of b2Fields) {
      if (!val) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: `${key} is required when Backblaze B2 storage is partially configured`,
        });
      }
    }
  }
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}

export const env = loadEnv();

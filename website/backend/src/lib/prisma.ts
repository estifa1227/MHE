import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';

/**
 * Ensures Neon pooled (`-pooler`) URLs include PgBouncer/SSL parameters required
 * by Prisma Client at runtime, while leaving local/direct URLs unchanged.
 */
export function buildRuntimeDatabaseUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.includes('-pooler')) {
      if (!parsed.searchParams.has('pgbouncer')) {
        parsed.searchParams.set('pgbouncer', 'true');
      }
      if (!parsed.searchParams.has('sslmode')) {
        parsed.searchParams.set('sslmode', 'require');
      }
      if (!parsed.searchParams.has('connection_limit')) {
        parsed.searchParams.set('connection_limit', '5');
      }
      return parsed.toString();
    }
  } catch {
    // Fall back to raw string if URL parsing is not applicable
  }
  return rawUrl;
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: {
      db: {
        url: buildRuntimeDatabaseUrl(env.DATABASE_URL),
      },
    },
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

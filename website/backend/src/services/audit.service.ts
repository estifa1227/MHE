import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';

export interface AuditLogInput {
  actorId?: string | null;
  action: string;
  targetEntity: string;
  targetId: string;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

export async function recordAuditLog(
  input: AuditLogInput,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const db = tx ?? prisma;
  await db.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      action: input.action,
      targetEntity: input.targetEntity,
      targetId: input.targetId,
      ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
      ipAddress: input.ipAddress ?? null,
    },
  });
}

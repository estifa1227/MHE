import { AccountStatus, Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import {
  generateOpaqueToken,
  hashPassword,
  parseDurationMs,
  sha256Hex,
  signAccessToken,
  verifyPassword,
} from '../lib/crypto.js';
import {
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
} from '../lib/errors.js';
import { env } from '../config/env.js';
import { recordAuditLog } from './audit.service.js';
import {
  normalizeDeaconProfileNames,
  type AccountStatus as SharedStatus,
  type Role as SharedRole,
} from '@mahbere/shared';

export interface AuthSessionResult {
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
  user: {
    id: string;
    email: string;
    fullName: string;
    fullNameAm: string | null;
    title: string | null;
    titleAm: string | null;
    role: SharedRole;
    status: SharedStatus;
  };
}

export async function registerDeacon(
  input: {
    email: string;
    password: string;
    fullName: string;
    fullNameAm?: string;
    title?: string;
    titleAm?: string;
    phone?: string;
    serviceStartYear?: number;
  },
  ipAddress?: string,
) {
  const email = input.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  const passwordHash = await hashPassword(input.password);
  const normalizedNames = normalizeDeaconProfileNames({
    fullName: input.fullName,
    fullNameAm: input.fullNameAm ?? null,
    title: input.title,
    titleAm: input.titleAm,
    role: Role.PENDING_DEACON,
  });

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email,
        passwordHash,
        fullName: normalizedNames.fullName,
        fullNameAm: normalizedNames.fullNameAm,
        title: normalizedNames.title,
        titleAm: normalizedNames.titleAm,
        phone: input.phone ?? null,
        serviceStartYear: input.serviceStartYear ?? null,
        role: Role.PENDING_DEACON,
        status: AccountStatus.PENDING,
        isPublicProfileVisible: false,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        fullNameAm: true,
        title: true,
        titleAm: true,
        role: true,
        status: true,
        createdAt: true,
      },
    });

    await recordAuditLog(
      {
        actorId: created.id,
        action: 'DEACON_REGISTERED',
        targetEntity: 'User',
        targetId: created.id,
        metadata: { email: created.email },
        ipAddress,
      },
      tx,
    );

    return created;
  });

  return user;
}

async function issueSessionForUser(user: {
  id: string;
  email: string;
  fullName: string;
  fullNameAm: string | null;
  title?: string | null;
  titleAm?: string | null;
  role: Role;
  status: AccountStatus;
}): Promise<AuthSessionResult> {
  const accessToken = signAccessToken({
    sub: user.id,
    role: user.role as SharedRole,
    status: user.status as SharedStatus,
  });

  const refreshToken = generateOpaqueToken(48);
  const tokenHash = sha256Hex(refreshToken);
  const refreshMs = parseDurationMs(
    env.JWT_REFRESH_EXPIRES_IN,
    7 * 24 * 60 * 60 * 1000,
  );
  const refreshTokenExpiresAt = new Date(Date.now() + refreshMs);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt: refreshTokenExpiresAt,
    },
  });

  return {
    accessToken,
    refreshToken,
    refreshTokenExpiresAt,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      fullNameAm: user.fullNameAm,
      title: user.title ?? null,
      titleAm: user.titleAm ?? null,
      role: user.role as SharedRole,
      status: user.status as SharedStatus,
    },
  };
}

export async function loginUser(
  input: { email: string; password: string },
  ipAddress?: string,
): Promise<AuthSessionResult> {
  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
  });

  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  if (user.status === AccountStatus.REJECTED) {
    throw new ForbiddenError('Your account registration was rejected');
  }
  if (user.status === AccountStatus.SUSPENDED) {
    throw new ForbiddenError('Your account has been suspended');
  }

  const session = await issueSessionForUser(user);

  await recordAuditLog({
    actorId: user.id,
    action: 'USER_LOGIN',
    targetEntity: 'User',
    targetId: user.id,
    ipAddress,
  });

  return session;
}

export async function refreshUserSession(
  rawRefreshToken: string,
): Promise<AuthSessionResult> {
  const tokenHash = sha256Hex(rawRefreshToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (
    !existing ||
    existing.revokedAt !== null ||
    existing.expiresAt <= new Date()
  ) {
    throw new UnauthorizedError('Invalid or expired refresh token');
  }

  if (
    existing.user.status === AccountStatus.REJECTED ||
    existing.user.status === AccountStatus.SUSPENDED
  ) {
    throw new ForbiddenError('Account is not permitted to refresh session');
  }

  await prisma.refreshToken.update({
    where: { id: existing.id },
    data: { revokedAt: new Date() },
  });

  return issueSessionForUser(existing.user);
}

export async function revokeRefreshToken(
  rawRefreshToken: string | undefined,
): Promise<void> {
  if (!rawRefreshToken) return;
  const tokenHash = sha256Hex(rawRefreshToken);
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  ipAddress?: string,
): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new UnauthorizedError('User not found');
  }

  const matches = await verifyPassword(currentPassword, user.passwordHash);
  if (!matches) {
    throw new UnauthorizedError('Current password is incorrect');
  }

  const newHash = await hashPassword(newPassword);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    });

    await tx.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await recordAuditLog(
      {
        actorId: userId,
        action: 'PASSWORD_CHANGED',
        targetEntity: 'User',
        targetId: userId,
        ipAddress,
      },
      tx,
    );
  });
}

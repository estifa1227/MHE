import type { NextFunction, Request, Response } from 'express';
import { YearlyCommitteeRole, YearlyCommitteeStatus } from '@prisma/client';
import {
  getCurrentEthiopianDateInAddisAbaba,
  type AccountStatus,
  type Role,
} from '@mahbere/shared';
import { prisma } from '../lib/prisma.js';
import { verifyAccessToken } from '../lib/crypto.js';
import { ForbiddenError, UnauthorizedError } from '../lib/errors.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  fullNameAm: string | null;
  title?: string | null;
  titleAm?: string | null;
  role: Role;
  status: AccountStatus;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or invalid authorization header');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new UnauthorizedError('Missing access token');
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new UnauthorizedError('Invalid or expired access token');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        fullName: true,
        fullNameAm: true,
        title: true,
        titleAm: true,
        role: true,
        status: true,
      },
    });

    if (!user) {
      throw new UnauthorizedError('User account no longer exists');
    }

    req.authUser = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      fullNameAm: user.fullNameAm,
      title: user.title,
      titleAm: user.titleAm,
      role: user.role as Role,
      status: user.status as AccountStatus,
    };

    next();
  } catch (error) {
    next(error);
  }
}

export function requireApproved(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const user = req.authUser;
  if (!user) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }

  if (user.status !== 'APPROVED') {
    const messages: Record<Exclude<AccountStatus, 'APPROVED'>, string> = {
      PENDING: 'Your account is pending administrator approval.',
      REJECTED: 'Your account registration was rejected.',
      SUSPENDED: 'Your account is currently suspended.',
    };
    next(new ForbiddenError(messages[user.status]));
    return;
  }

  next();
}

export function requireRole(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = req.authUser;
    if (!user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    if (user.status !== 'APPROVED') {
      next(
        new ForbiddenError(
          `Access denied: account status is ${user.status}, APPROVED required`,
        ),
      );
      return;
    }

    if (!allowedRoles.includes(user.role)) {
      next(
        new ForbiddenError(
          'Access denied: insufficient permissions for this resource',
        ),
      );
      return;
    }

    next();
  };
}

export function requireCommitteeOrRole(
  committeeRole: YearlyCommitteeRole,
  allowedRoles: Role[],
) {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = req.authUser;
      if (!user) {
        next(new UnauthorizedError('Authentication required'));
        return;
      }

      if (user.status !== 'APPROVED') {
        next(
          new ForbiddenError(
            `Access denied: account status is ${user.status}, APPROVED required`,
          ),
        );
        return;
      }

      if (allowedRoles.includes(user.role)) {
        next();
        return;
      }

      const currentEthYear = getCurrentEthiopianDateInAddisAbaba().year;
      const requestedYearRaw =
        req.query?.ethiopianYear ??
        (req.body && typeof req.body === 'object'
          ? (req.body as { ethiopianYear?: unknown }).ethiopianYear
          : undefined);
      const requestedYear =
        requestedYearRaw !== undefined && requestedYearRaw !== ''
          ? Number(requestedYearRaw)
          : undefined;

      // Past-year terms cannot be used to access or mutate controller endpoints
      if (
        requestedYear !== undefined &&
        Number.isInteger(requestedYear) &&
        requestedYear !== currentEthYear
      ) {
        next(
          new ForbiddenError(
            'Committee access is restricted to the active current Ethiopian year term.',
          ),
        );
        return;
      }

      const activeTerm = await prisma.yearlyCommitteeAssignment?.findFirst?.({
        where: {
          userId: user.id,
          ethiopianYear: currentEthYear,
          committeeRole,
          status: YearlyCommitteeStatus.ACTIVE,
        },
        select: { id: true },
      });

      if (!activeTerm) {
        next(
          new ForbiddenError(
            'Access denied: active yearly committee role or administrator permission required',
          ),
        );
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

export const requireFinanceAccess = requireCommitteeOrRole(
  YearlyCommitteeRole.FINANCE_CONTROLLER,
  ['ADMIN'],
);

export const requireAttendanceAccess = requireCommitteeOrRole(
  YearlyCommitteeRole.ATTENDANCE_CONTROLLER,
  ['ADMIN', 'ATTENDANCE_OFFICER'],
);

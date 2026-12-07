import { Router } from 'express';
import { AccountStatus, ContentCategory } from '@prisma/client';
import { z } from 'zod';
import {
  DailyLiturgicalQuerySchema,
  PublicContentQuerySchema,
} from '@mahbere/shared';
import { prisma } from '../lib/prisma.js';
import { NotFoundError } from '../lib/errors.js';
import { validateRequest } from '../middleware/validate.js';
import { getPublicDailyLiturgicalReading } from '../services/dailyLiturgical.service.js';

export const publicRouter = Router();

/**
 * STRICT PUBLIC PROJECTION (Section 3 of PROJECT_SPEC.md):
 * Never select email, phone, passwordHash, role, status, telegramLink,
 * attendanceRecords, or zikrTeraAssignments.
 */
export const PUBLIC_DEACON_SELECT = {
  id: true,
  fullName: true,
  fullNameAm: true,
  title: true,
  titleAm: true,
  publicTitle: true,
  publicTitleAm: true,
  publicBio: true,
  publicBioAm: true,
  publicAchievements: true,
  publicAchievementsAm: true,
  avatarUrl: true,
  serviceStartYear: true,
} as const;

const PUBLIC_CONTENT_SELECT = {
  id: true,
  category: true,
  slug: true,
  titleEn: true,
  titleAm: true,
  summaryEn: true,
  summaryAm: true,
  bodyEn: true,
  bodyAm: true,
  imageUrl: true,
  sortOrder: true,
  publishedAt: true,
} as const;

publicRouter.get('/site-config', async (_req, res, next) => {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: 'site_identity' },
    });
    res.status(200).json({ siteIdentity: setting?.value ?? null });
  } catch (error) {
    next(error);
  }
});

publicRouter.get('/overview', async (_req, res, next) => {
  try {
    const [about, missions, activities, news, gallery, deacons, siteSetting] =
      await Promise.all([
        prisma.publicContent.findMany({
          where: { category: ContentCategory.ABOUT, isPublished: true },
          orderBy: [{ sortOrder: 'asc' }, { publishedAt: 'desc' }],
          select: PUBLIC_CONTENT_SELECT,
          take: 2,
        }),
        prisma.publicContent.findMany({
          where: { category: ContentCategory.MISSION, isPublished: true },
          orderBy: [{ sortOrder: 'asc' }],
          select: PUBLIC_CONTENT_SELECT,
          take: 6,
        }),
        prisma.publicContent.findMany({
          where: { category: ContentCategory.ACTIVITY, isPublished: true },
          orderBy: [{ sortOrder: 'asc' }, { publishedAt: 'desc' }],
          select: PUBLIC_CONTENT_SELECT,
          take: 4,
        }),
        prisma.publicContent.findMany({
          where: { category: ContentCategory.NEWS, isPublished: true },
          orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
          select: PUBLIC_CONTENT_SELECT,
          take: 4,
        }),
        prisma.publicContent.findMany({
          where: { category: ContentCategory.GALLERY, isPublished: true },
          orderBy: [{ sortOrder: 'asc' }, { publishedAt: 'desc' }],
          select: PUBLIC_CONTENT_SELECT,
          take: 6,
        }),
        prisma.user.findMany({
          where: {
            status: AccountStatus.APPROVED,
            isPublicProfileVisible: true,
          },
          orderBy: [{ serviceStartYear: 'asc' }, { fullName: 'asc' }],
          select: PUBLIC_DEACON_SELECT,
          take: 6,
        }),
        prisma.systemSetting.findUnique({
          where: { key: 'site_identity' },
        }),
      ]);

    res.status(200).json({
      about,
      missions,
      activities,
      news,
      gallery,
      featuredDeacons: deacons,
      siteIdentity: siteSetting?.value ?? null,
    });
  } catch (error) {
    next(error);
  }
});

publicRouter.get(
  '/content',
  validateRequest({ query: PublicContentQuerySchema }),
  async (req, res, next) => {
    try {
      const { category, limit } = req.query as unknown as {
        category?: ContentCategory;
        limit?: number;
      };

      const items = await prisma.publicContent.findMany({
        where: {
          isPublished: true,
          ...(category ? { category } : {}),
        },
        orderBy: [{ sortOrder: 'asc' }, { publishedAt: 'desc' }],
        select: PUBLIC_CONTENT_SELECT,
        ...(limit ? { take: limit } : {}),
      });

      res.status(200).json({ items });
    } catch (error) {
      next(error);
    }
  },
);

publicRouter.get(
  '/content/:slug',
  validateRequest({
    params: z.object({ slug: z.string().trim().min(1).max(120) }),
  }),
  async (req, res, next) => {
    try {
      const slug = String(req.params.slug);
      const item = await prisma.publicContent.findFirst({
        where: {
          slug,
          isPublished: true,
        },
        select: PUBLIC_CONTENT_SELECT,
      });

      if (!item) {
        throw new NotFoundError('Public content entry not found');
      }

      res.status(200).json({ item });
    } catch (error) {
      next(error);
    }
  },
);

publicRouter.get('/deacons', async (_req, res, next) => {
  try {
    const deacons = await prisma.user.findMany({
      where: {
        status: AccountStatus.APPROVED,
        isPublicProfileVisible: true,
      },
      orderBy: [{ serviceStartYear: 'asc' }, { fullName: 'asc' }],
      select: PUBLIC_DEACON_SELECT,
    });

    res.status(200).json({ deacons });
  } catch (error) {
    next(error);
  }
});

publicRouter.get(
  '/daily-liturgical',
  validateRequest({ query: DailyLiturgicalQuerySchema }),
  async (req, res, next) => {
    try {
      const q = req.query as {
        month?: string;
        day?: string;
        year?: string;
      };
      const result = await getPublicDailyLiturgicalReading({
        ...(q.month !== undefined ? { month: Number(q.month) } : {}),
        ...(q.day !== undefined ? { day: Number(q.day) } : {}),
        ...(q.year !== undefined ? { year: Number(q.year) } : {}),
      });
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
);

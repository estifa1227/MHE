import { Router } from 'express';
import {
  AccountStatus,
  LiturgicalMediaType,
  Prisma,
  Role,
  YearlyCommitteeRole,
  YearlyCommitteeStatus,
  ZikrTeraStatus,
} from '@prisma/client';
import { z } from 'zod';
import {
  AccountStatusSchema,
  AdminDeaconCurationSchema,
  AdminReviewDeaconSchema,
  DailyLiturgicalBulkUpsertSchema,
  DailyLiturgicalUpsertSchema,
  EthiopianMonthSchema,
  LiturgicalResourceMetadataSchema,
  LiturgicalResourceUpdateSchema,
  PresignUploadRequestSchema,
  PublicContentCreateSchema,
  PublicContentUpdateSchema,
  SiteIdentitySchema,
  SystemSettingUpdateSchema,
  UuidParamSchema,
  YearlyCommitteeAssignSchema,
  YearlyCommitteeQuerySchema,
  YearlyCommitteeStatusUpdateSchema,
  normalizeDeaconProfileNames,
} from '@mahbere/shared';
import { prisma } from '../lib/prisma.js';
import { BadRequestError, ConflictError, NotFoundError } from '../lib/errors.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  getAllowedMimeInfo,
  handleLibraryUpload,
  removeLibraryFileSafe,
} from '../middleware/libraryUpload.js';
import {
  assertSafeB2ObjectKey,
  createPresignedUploadUrl,
  deleteStoredFileSafe,
  headB2Object,
  isB2Configured,
  putFileToB2FromDisk,
} from '../services/storage.service.js';
import { validateRequest } from '../middleware/validate.js';
import { recordAuditLog } from '../services/audit.service.js';
import {
  bulkUpsertDailyLiturgicalReadings,
  upsertDailyLiturgicalReading,
} from '../services/dailyLiturgical.service.js';
import { sendTestNotification } from '../services/telegram.service.js';
import {
  assignCommitteeMember,
  listCommitteeAssignments,
  updateCommitteeAssignmentStatus,
} from '../services/committee.service.js';

export const adminRouter = Router();

adminRouter.use(authenticate, requireRole('ADMIN'));

adminRouter.get('/overview', async (_req, res, next) => {
  try {
    const [
      statusCounts,
      approvedTotal,
      telegramLinkedCount,
      upcomingZikrTera,
      attendanceCounts,
    ] = await Promise.all([
      prisma.user.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      prisma.user.count({
        where: { status: AccountStatus.APPROVED },
      }),
      prisma.telegramLink.count({
        where: {
          isActive: true,
          user: { status: AccountStatus.APPROVED },
        },
      }),
      prisma.zikrTeraEvent.findFirst({
        where: {
          status: { in: [ZikrTeraStatus.DRAFT, ZikrTeraStatus.CONFIRMED] },
          scheduledGregorianDate: { gte: new Date(new Date().toISOString().slice(0, 10)) },
        },
        orderBy: { scheduledGregorianDate: 'asc' },
        include: {
          assignments: {
            orderBy: { slotNumber: 'asc' },
            include: {
              deacon: {
                select: { id: true, fullName: true, fullNameAm: true },
              },
            },
          },
        },
      }),
      prisma.attendanceRecord.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
    ]);

    const deaconsByStatus = {
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0,
      SUSPENDED: 0,
    };
    for (const row of statusCounts) {
      deaconsByStatus[row.status] = row._count._all;
    }

    const totalAttendance = attendanceCounts.reduce(
      (sum, row) => sum + row._count._all,
      0,
    );
    const presentAttendance =
      attendanceCounts.find((row) => row.status === 'PRESENT')?._count._all ??
      0;

    res.status(200).json({
      deaconsByStatus,
      telegramLinkRate:
        approvedTotal > 0
          ? Math.round((telegramLinkedCount / approvedTotal) * 100)
          : 0,
      telegramLinkedCount,
      approvedTotal,
      attendanceRate:
        totalAttendance > 0
          ? Math.round((presentAttendance / totalAttendance) * 100)
          : 0,
      upcomingZikrTera,
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.get(
  '/deacons',
  validateRequest({
    query: z.object({ status: AccountStatusSchema.optional() }),
  }),
  async (req, res, next) => {
    try {
      const status = req.query.status as AccountStatus | undefined;
      const deacons = await prisma.user.findMany({
        where: status ? { status } : undefined,
        orderBy: [{ createdAt: 'desc' }],
        select: {
          id: true,
          email: true,
          fullName: true,
          fullNameAm: true,
          title: true,
          titleAm: true,
          phone: true,
          role: true,
          status: true,
          telegramNotificationsEnabled: true,
          isPublicProfileVisible: true,
          publicTitle: true,
          publicTitleAm: true,
          publicBio: true,
          publicBioAm: true,
          publicAchievements: true,
          publicAchievementsAm: true,
          avatarUrl: true,
          serviceStartYear: true,
          approvedAt: true,
          createdAt: true,
          telegramLink: {
            select: { isActive: true, linkedAt: true },
          },
        },
      });

      res.status(200).json({ deacons });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.patch(
  '/deacons/:id/review',
  validateRequest({
    params: UuidParamSchema,
    body: AdminReviewDeaconSchema,
  }),
  async (req, res, next) => {
    try {
      const targetId = String(req.params.id);
      const actorId = req.authUser!.id;
      const { action, role } = req.body as {
        action: 'APPROVE' | 'REJECT' | 'SUSPEND';
        role?: 'DEACON' | 'ATTENDANCE_OFFICER' | 'ADMIN';
      };

      const existing = await prisma.user.findUnique({ where: { id: targetId } });
      if (!existing) {
        throw new NotFoundError('Deacon account not found');
      }

      if (targetId === actorId && (action === 'SUSPEND' || action === 'REJECT')) {
        throw new BadRequestError(
          'Administrators cannot suspend or reject their own account',
        );
      }

      if (targetId === actorId && role && role !== Role.ADMIN) {
        throw new BadRequestError(
          'Administrators cannot demote their own ADMIN role',
        );
      }

      const statusMap: Record<'APPROVE' | 'REJECT' | 'SUSPEND', AccountStatus> = {
        APPROVE: AccountStatus.APPROVED,
        REJECT: AccountStatus.REJECTED,
        SUSPEND: AccountStatus.SUSPENDED,
      };

      const nextStatus = statusMap[action];
      let nextRole = existing.role;
      if (action === 'APPROVE') {
        nextRole =
          (role as Role | undefined) ??
          (existing.role === Role.PENDING_DEACON ? Role.DEACON : existing.role);
      }

      const normalizedReviewNames =
        action === 'APPROVE' && nextRole !== Role.ADMIN && existing.fullName
          ? normalizeDeaconProfileNames({
              fullName: existing.fullName,
              fullNameAm: existing.fullNameAm,
              title: existing.title,
              titleAm: existing.titleAm,
              role: nextRole,
            })
          : null;

      const updated = await prisma.$transaction(async (tx) => {
        const user = await tx.user.update({
          where: { id: targetId },
          data: {
            status: nextStatus,
            role: nextRole,
            ...(normalizedReviewNames
              ? {
                  fullName: normalizedReviewNames.fullName,
                  fullNameAm: normalizedReviewNames.fullNameAm,
                  title: normalizedReviewNames.title,
                  titleAm: normalizedReviewNames.titleAm,
                }
              : {}),
            ...(action === 'APPROVE'
              ? { approvedAt: new Date(), approvedById: actorId }
              : { isPublicProfileVisible: false }),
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
            isPublicProfileVisible: true,
            approvedAt: true,
          },
        });

        await recordAuditLog(
          {
            actorId,
            action: `DEACON_${action}`,
            targetEntity: 'User',
            targetId,
            metadata: {
              previousStatus: existing.status,
              newStatus: nextStatus,
              previousRole: existing.role,
              newRole: nextRole,
            },
            ipAddress: req.ip,
          },
          tx,
        );

        return user;
      });

      res.status(200).json({ user: updated });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.patch(
  '/deacons/:id/curation',
  validateRequest({
    params: UuidParamSchema,
    body: AdminDeaconCurationSchema,
  }),
  async (req, res, next) => {
    try {
      const targetId = String(req.params.id);
      const actorId = req.authUser!.id;
      const existing = await prisma.user.findUnique({ where: { id: targetId } });
      if (!existing) {
        throw new NotFoundError('Deacon account not found');
      }

      if (
        req.body.isPublicProfileVisible === true &&
        existing.status !== AccountStatus.APPROVED
      ) {
        throw new BadRequestError(
          'Only APPROVED deacons can be made visible on the public website',
        );
      }

      const hasTitleChange =
        req.body.title !== undefined || req.body.titleAm !== undefined;
      const normalizedCurationNames = hasTitleChange && existing.fullName
        ? normalizeDeaconProfileNames({
            fullName: existing.fullName,
            fullNameAm: existing.fullNameAm,
            title:
              req.body.title !== undefined
                ? req.body.title
                : req.body.titleAm !== undefined
                  ? null
                  : existing.title,
            titleAm:
              req.body.titleAm !== undefined
                ? req.body.titleAm
                : req.body.title !== undefined
                  ? null
                  : existing.titleAm,
            role: existing.role,
            stripExtraTitles: [existing.title, existing.titleAm],
          })
        : null;

      const updated = await prisma.$transaction(async (tx) => {
        const user = await tx.user.update({
          where: { id: targetId },
          data: {
            ...req.body,
            ...(normalizedCurationNames
              ? {
                  fullName: normalizedCurationNames.fullName,
                  fullNameAm: normalizedCurationNames.fullNameAm,
                  title: normalizedCurationNames.title,
                  titleAm: normalizedCurationNames.titleAm,
                }
              : {}),
          },
          select: {
            id: true,
            fullName: true,
            fullNameAm: true,
            title: true,
            titleAm: true,
            status: true,
            isPublicProfileVisible: true,
            publicTitle: true,
            publicTitleAm: true,
            publicBio: true,
            publicBioAm: true,
            publicAchievements: true,
            publicAchievementsAm: true,
            avatarUrl: true,
            serviceStartYear: true,
          },
        });

        await recordAuditLog(
          {
            actorId,
            action: 'DEACON_PUBLIC_CURATION_UPDATED',
            targetEntity: 'User',
            targetId,
            metadata: {
              isPublicProfileVisible: user.isPublicProfileVisible,
              updatedFields: Object.keys(req.body),
            },
            ipAddress: req.ip,
          },
          tx,
        );

        return user;
      });

      res.status(200).json({ user: updated });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.delete(
  '/deacons/:id',
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      const targetId = String(req.params.id);
      const actorId = req.authUser!.id;

      if (targetId === actorId) {
        throw new BadRequestError('Administrators cannot delete their own account');
      }

      const existing = await prisma.user.findUnique({ where: { id: targetId } });
      if (!existing) {
        throw new NotFoundError('Deacon account not found');
      }

      await prisma.$transaction(async (tx) => {
        await tx.user.delete({ where: { id: targetId } });
        await recordAuditLog(
          {
            actorId,
            action: 'DEACON_DELETED',
            targetEntity: 'User',
            targetId,
            metadata: { email: existing.email, fullName: existing.fullName },
            ipAddress: req.ip,
          },
          tx,
        );
      });

      res.status(200).json({ deleted: true });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.get('/content', async (_req, res, next) => {
  try {
    const items = await prisma.publicContent.findMany({
      orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
    res.status(200).json({ items });
  } catch (error) {
    next(error);
  }
});

adminRouter.post(
  '/content',
  validateRequest({ body: PublicContentCreateSchema }),
  async (req, res, next) => {
    try {
      const actorId = req.authUser!.id;
      const resolvedPublishedAt = req.body.publishedAt
        ? new Date(req.body.publishedAt)
        : req.body.isPublished
          ? new Date()
          : null;
      const item = await prisma.$transaction(async (tx) => {
        const created = await tx.publicContent.create({
          data: {
            ...req.body,
            authorId: actorId,
            publishedAt: resolvedPublishedAt,
          },
        });

        await recordAuditLog(
          {
            actorId,
            action: 'PUBLIC_CONTENT_CREATED',
            targetEntity: 'PublicContent',
            targetId: created.id,
            metadata: { category: created.category, slug: created.slug },
            ipAddress: req.ip,
          },
          tx,
        );

        return created;
      });

      res.status(201).json({ item });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.patch(
  '/content/:id',
  validateRequest({
    params: UuidParamSchema,
    body: PublicContentUpdateSchema,
  }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const actorId = req.authUser!.id;
      const existing = await prisma.publicContent.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundError('Public content entry not found');
      }

      const publishedAt =
        req.body.publishedAt !== undefined
          ? req.body.publishedAt
            ? new Date(req.body.publishedAt)
            : null
          : req.body.isPublished === true && !existing.publishedAt
            ? new Date()
            : req.body.isPublished === false
              ? null
              : existing.publishedAt;

      const item = await prisma.$transaction(async (tx) => {
        const updated = await tx.publicContent.update({
          where: { id },
          data: {
            ...req.body,
            publishedAt,
          },
        });

        await recordAuditLog(
          {
            actorId,
            action: 'PUBLIC_CONTENT_UPDATED',
            targetEntity: 'PublicContent',
            targetId: updated.id,
            metadata: { updatedFields: Object.keys(req.body) },
            ipAddress: req.ip,
          },
          tx,
        );

        return updated;
      });

      res.status(200).json({ item });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.delete(
  '/content/:id',
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const actorId = req.authUser!.id;
      const existing = await prisma.publicContent.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundError('Public content entry not found');
      }

      await prisma.$transaction(async (tx) => {
        await tx.publicContent.delete({ where: { id } });
        await recordAuditLog(
          {
            actorId,
            action: 'PUBLIC_CONTENT_DELETED',
            targetEntity: 'PublicContent',
            targetId: id,
            metadata: { slug: existing.slug, category: existing.category },
            ipAddress: req.ip,
          },
          tx,
        );
      });

      res.status(200).json({ deleted: true });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.get(
  '/audit-logs',
  validateRequest({
    query: z.object({
      limit: z.coerce.number().int().min(1).max(200).default(50),
    }),
  }),
  async (req, res, next) => {
    try {
      const limit = Number(req.query.limit ?? 50);
      const logs = await prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: {
          actor: {
            select: { id: true, fullName: true, email: true, role: true },
          },
        },
      });
      res.status(200).json({ logs });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.get('/settings', async (_req, res, next) => {
  try {
    const settings = await prisma.systemSetting.findMany({
      orderBy: { key: 'asc' },
    });
    res.status(200).json({ settings });
  } catch (error) {
    next(error);
  }
});

adminRouter.put(
  '/settings/:key',
  validateRequest({
    params: z.object({ key: z.string().trim().min(2).max(100) }),
    body: SystemSettingUpdateSchema,
  }),
  async (req, res, next) => {
    try {
      const key = String(req.params.key);
      const actorId = req.authUser!.id;
      const value = req.body.value as Prisma.InputJsonValue;
      const description = req.body.description as string | undefined;

      const setting = await prisma.$transaction(async (tx) => {
        const saved = await tx.systemSetting.upsert({
          where: { key },
          create: {
            key,
            value,
            description: description ?? null,
            updatedById: actorId,
          },
          update: {
            value,
            ...(description !== undefined ? { description } : {}),
            updatedById: actorId,
          },
        });

        await recordAuditLog(
          {
            actorId,
            action: 'SYSTEM_SETTING_UPDATED',
            targetEntity: 'SystemSetting',
            targetId: key,
            metadata: { key, value },
            ipAddress: req.ip,
          },
          tx,
        );

        return saved;
      });

      res.status(200).json({ setting });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.delete(
  '/settings/:key',
  validateRequest({
    params: z.object({ key: z.string().trim().min(2).max(100) }),
  }),
  async (req, res, next) => {
    try {
      const key = String(req.params.key);
      const actorId = req.authUser!.id;

      await prisma.$transaction(async (tx) => {
        await tx.systemSetting.deleteMany({ where: { key } });
        await recordAuditLog(
          {
            actorId,
            action: 'SYSTEM_SETTING_DELETED',
            targetEntity: 'SystemSetting',
            targetId: key,
            ipAddress: req.ip,
          },
          tx,
        );
      });

      res.status(200).json({ deleted: true });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.put(
  '/site-identity',
  validateRequest({ body: SiteIdentitySchema }),
  async (req, res, next) => {
    try {
      const actorId = req.authUser!.id;
      const value = req.body as Prisma.InputJsonValue;

      const setting = await prisma.$transaction(async (tx) => {
        const saved = await tx.systemSetting.upsert({
          where: { key: 'site_identity' },
          create: {
            key: 'site_identity',
            value,
            description: 'Public website branding, home hero text, and contact details',
            updatedById: actorId,
          },
          update: {
            value,
            updatedById: actorId,
          },
        });

        await recordAuditLog(
          {
            actorId,
            action: 'SITE_IDENTITY_UPDATED',
            targetEntity: 'SystemSetting',
            targetId: 'site_identity',
            metadata: { siteNameEn: req.body.siteNameEn, siteNameAm: req.body.siteNameAm },
            ipAddress: req.ip,
          },
          tx,
        );

        return saved;
      });

      res.status(200).json({ siteIdentity: setting.value });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.delete('/site-identity', async (req, res, next) => {
  try {
    const actorId = req.authUser!.id;
    const emptyIdentity: Prisma.InputJsonValue = {
      siteNameEn: '',
      siteNameAm: '',
      subtitleEn: '',
      subtitleAm: '',
      heroBadgeEn: '',
      heroBadgeAm: '',
      heroTitleEn: '',
      heroTitleAm: '',
      heroSubtitleEn: '',
      heroSubtitleAm: '',
      emblemTitleAm: '',
      emblemTitleEn: '',
      emblemQuoteEn: '',
      emblemQuoteAm: '',
      contactLocationEn: '',
      contactLocationAm: '',
      contactEmail: '',
      contactPhone: '',
      telegramUrl: '',
      facebookUrl: '',
      youtubeUrl: '',
      footerTaglineEn: '',
      footerTaglineAm: '',
    };

    await prisma.$transaction(async (tx) => {
      await tx.systemSetting.upsert({
        where: { key: 'site_identity' },
        create: {
          key: 'site_identity',
          value: emptyIdentity,
          description: 'Public website branding, home hero text, and contact details',
          updatedById: actorId,
        },
        update: {
          value: emptyIdentity,
          updatedById: actorId,
        },
      });

      await recordAuditLog(
        {
          actorId,
          action: 'SITE_IDENTITY_CLEARED',
          targetEntity: 'SystemSetting',
          targetId: 'site_identity',
          ipAddress: req.ip,
        },
        tx,
      );
    });

    res.status(200).json({ cleared: true, siteIdentity: emptyIdentity });
  } catch (error) {
    next(error);
  }
});

adminRouter.get('/library', async (_req, res, next) => {
  try {
    const resources = await prisma.liturgicalResource.findMany({
      orderBy: [{ createdAt: 'desc' }],
      include: {
        uploadedBy: {
          select: { id: true, fullName: true, fullNameAm: true },
        },
      },
    });
    res.status(200).json({ resources });
  } catch (error) {
    next(error);
  }
});

adminRouter.post(
  '/library/presign-upload',
  validateRequest({ body: PresignUploadRequestSchema }),
  async (req, res, next) => {
    try {
      const { mimeType, fileSizeBytes } = req.body as {
        mimeType: string;
        fileSizeBytes: number;
      };
      const mimeInfo = getAllowedMimeInfo(mimeType);
      if (!mimeInfo) {
        throw new BadRequestError(
          `Unsupported file type "${mimeType}". Allowed: PDF, MP3, M4A, WAV, MP4.`,
        );
      }
      if (fileSizeBytes > mimeInfo.maxBytes) {
        const maxMb = Math.round(mimeInfo.maxBytes / (1024 * 1024));
        throw new BadRequestError(
          `${mimeInfo.mediaType} file exceeds maximum allowed size (${maxMb} MB)`,
        );
      }

      if (!isB2Configured()) {
        res.status(200).json({ mode: 'multipart' });
        return;
      }

      const presigned = await createPresignedUploadUrl({
        scope: 'library',
        ext: mimeInfo.ext,
        contentType: mimeInfo.canonicalMime,
        contentLength: fileSizeBytes,
      });
      res.status(200).json({ mode: 'presigned', ...presigned });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.post(
  '/library',
  handleLibraryUpload,
  async (req, res, next) => {
    let uploadedB2Key: string | null = null;
    try {
      const parsed = LiturgicalResourceMetadataSchema.safeParse(req.body);
      if (!parsed.success) {
        if (req.file) {
          await removeLibraryFileSafe(req.file.filename);
        }
        next(parsed.error);
        return;
      }

      const data = parsed.data;
      const actorId = req.authUser!.id;

      let mediaType: LiturgicalMediaType;
      let fileUrl: string;
      let fileSizeBytes: number | null = null;
      let mimeType: string | null = null;

      if (req.file) {
        const mimeInfo = getAllowedMimeInfo(req.file.mimetype);
        if (!mimeInfo) {
          await removeLibraryFileSafe(req.file.filename);
          throw new BadRequestError('Unsupported file MIME type');
        }
        mediaType = mimeInfo.mediaType;
        fileSizeBytes = req.file.size;
        mimeType = mimeInfo.canonicalMime;

        if (isB2Configured()) {
          fileUrl = await putFileToB2FromDisk({
            scope: 'library',
            localFilePath: req.file.path,
            ext: mimeInfo.ext,
            contentType: mimeInfo.canonicalMime,
          });
          uploadedB2Key = fileUrl;
          await removeLibraryFileSafe(req.file.filename);
        } else {
          fileUrl = req.file.filename;
        }
      } else if (data.objectKey) {
        if (!isB2Configured()) {
          throw new BadRequestError(
            'Cloud library object key cannot be verified because Backblaze B2 is not configured.',
          );
        }
        const safeKey = assertSafeB2ObjectKey(data.objectKey, 'library');
        const existingResource = await prisma.liturgicalResource.findFirst?.({
          where: { fileUrl: safeKey },
          select: { id: true },
        });
        if (existingResource) {
          throw new ConflictError(
            'Library object key is already attached to an existing resource.',
          );
        }

        const head = await headB2Object(safeKey);
        if (!head) {
          throw new NotFoundError(
            'Uploaded library file was not found in cloud storage.',
          );
        }
        const mimeInfo = head.contentType
          ? getAllowedMimeInfo(head.contentType)
          : null;
        if (!mimeInfo) {
          throw new BadRequestError('Unsupported uploaded file MIME type');
        }
        if (head.contentLength <= 0 || head.contentLength > mimeInfo.maxBytes) {
          const maxMb = Math.round(mimeInfo.maxBytes / (1024 * 1024));
          throw new BadRequestError(
            `${mimeInfo.mediaType} file exceeds maximum allowed size (${maxMb} MB)`,
          );
        }

        mediaType = mimeInfo.mediaType;
        fileUrl = safeKey;
        fileSizeBytes = head.contentLength;
        mimeType = mimeInfo.canonicalMime;
      } else if (data.externalUrl) {
        mediaType = LiturgicalMediaType.EXTERNAL_LINK;
        fileUrl = data.externalUrl;
      } else {
        throw new BadRequestError(
          'Either an uploaded file (PDF/Audio/Video) or a valid externalUrl is required',
        );
      }

      const resource = await prisma
        .$transaction(async (tx) => {
          const created = await tx.liturgicalResource.create({
            data: {
              titleAmharic: data.titleAmharic,
              titleEnglish: data.titleEnglish,
              description: data.description ?? null,
              category: data.category,
              mediaType,
              fileUrl,
              fileSizeBytes,
              mimeType,
              uploadedById: actorId,
              isPublished: data.isPublished,
            },
          });

          await recordAuditLog(
            {
              actorId,
              action: 'LITURGICAL_RESOURCE_CREATED',
              targetEntity: 'LiturgicalResource',
              targetId: created.id,
              metadata: {
                category: created.category,
                mediaType: created.mediaType,
                titleEnglish: created.titleEnglish,
              },
              ipAddress: req.ip,
            },
            tx,
          );

          return created;
        })
        .catch(async (err) => {
          if (req.file) {
            await removeLibraryFileSafe(req.file.filename);
          }
          if (uploadedB2Key) {
            await deleteStoredFileSafe('library', uploadedB2Key);
          }
          throw err;
        });

      res.status(201).json({ resource });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.patch(
  '/library/:id',
  validateRequest({
    params: UuidParamSchema,
    body: LiturgicalResourceUpdateSchema,
  }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const actorId = req.authUser!.id;
      const existing = await prisma.liturgicalResource.findUnique({
        where: { id },
      });
      if (!existing) {
        throw new NotFoundError('Liturgical resource not found');
      }

      const resource = await prisma.$transaction(async (tx) => {
        const updated = await tx.liturgicalResource.update({
          where: { id },
          data: req.body,
        });

        await recordAuditLog(
          {
            actorId,
            action: 'LITURGICAL_RESOURCE_UPDATED',
            targetEntity: 'LiturgicalResource',
            targetId: id,
            metadata: { updatedFields: Object.keys(req.body) },
            ipAddress: req.ip,
          },
          tx,
        );

        return updated;
      });

      res.status(200).json({ resource });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.delete(
  '/library/:id',
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const actorId = req.authUser!.id;
      const existing = await prisma.liturgicalResource.findUnique({
        where: { id },
      });
      if (!existing) {
        throw new NotFoundError('Liturgical resource not found');
      }

      await prisma.$transaction(async (tx) => {
        await tx.liturgicalResource.delete({ where: { id } });
        await recordAuditLog(
          {
            actorId,
            action: 'LITURGICAL_RESOURCE_DELETED',
            targetEntity: 'LiturgicalResource',
            targetId: id,
            metadata: {
              titleEnglish: existing.titleEnglish,
              mediaType: existing.mediaType,
            },
            ipAddress: req.ip,
          },
          tx,
        );
      });

      if (existing.mediaType !== LiturgicalMediaType.EXTERNAL_LINK) {
        await deleteStoredFileSafe('library', existing.fileUrl);
      }

      res.status(200).json({ deleted: true });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.get(
  '/daily-liturgical',
  validateRequest({
    query: z.object({
      month: z.coerce.number().pipe(EthiopianMonthSchema).optional(),
    }),
  }),
  async (req, res, next) => {
    try {
      const month = req.query.month ? Number(req.query.month) : undefined;
      const readings = await prisma.dailyLiturgicalReading.findMany({
        where: month ? { ethiopianMonth: month } : undefined,
        orderBy: [
          { ethiopianMonth: 'asc' },
          { ethiopianDay: 'asc' },
          { ethiopianYear: 'asc' },
        ],
      });
      res.status(200).json({ readings });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.put(
  '/daily-liturgical',
  validateRequest({ body: DailyLiturgicalUpsertSchema }),
  async (req, res, next) => {
    try {
      const reading = await upsertDailyLiturgicalReading(
        req.body,
        req.authUser!.id,
        req.ip,
      );
      res.status(200).json({ reading });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.post(
  '/daily-liturgical/bulk',
  validateRequest({ body: DailyLiturgicalBulkUpsertSchema }),
  async (req, res, next) => {
    try {
      const readings = await bulkUpsertDailyLiturgicalReadings(
        req.body.readings,
        req.authUser!.id,
        req.ip,
      );
      res.status(200).json({ count: readings.length, readings });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.delete(
  '/daily-liturgical/:id',
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.dailyLiturgicalReading.findUnique({
        where: { id },
      });
      if (!existing) {
        throw new NotFoundError('Daily liturgical reading not found');
      }

      await prisma.$transaction(async (tx) => {
        await tx.dailyLiturgicalReading.delete({ where: { id } });
        await recordAuditLog(
          {
            actorId: req.authUser!.id,
            action: 'DAILY_LITURGICAL_DELETED',
            targetEntity: 'DailyLiturgicalReading',
            targetId: id,
            metadata: {
              ethiopianMonth: existing.ethiopianMonth,
              ethiopianDay: existing.ethiopianDay,
              ethiopianYear: existing.ethiopianYear,
            },
            ipAddress: req.ip,
          },
          tx,
        );
      });

      res.status(200).json({ deleted: true });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.post(
  '/notifications/test',
  validateRequest({
    body: z.object({
      targetUserId: z.string().uuid().optional(),
      titleEn: z
        .string()
        .trim()
        .min(1)
        .max(200)
        .default('Test Notification — Mahbere Estifanos'),
      titleAm: z
        .string()
        .trim()
        .min(1)
        .max(200)
        .default('የሙከራ መልእክት — ማኅበረ እስጢፋኖስ'),
      bodyEn: z
        .string()
        .trim()
        .min(1)
        .max(1000)
        .default('This is a test notification verifying In-App and Telegram delivery.'),
      bodyAm: z
        .string()
        .trim()
        .min(1)
        .max(1000)
        .default('ይህ የውስጥ መተግበሪያ እና የቴሌግራም ማሳወቂያ መልእክት በትክክል መድረሱን ለመፈተሽ የተላከ የሙከራ መልእክት ነው።'),
    }),
  }),
  async (req, res, next) => {
    try {
      const result = await sendTestNotification({
        actorId: req.authUser!.id,
        ...req.body,
        ipAddress: req.ip,
      });
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.get(
  '/committee',
  validateRequest({ query: YearlyCommitteeQuerySchema }),
  async (req, res, next) => {
    try {
      const q = req.query as {
        ethiopianYear?: string;
        committeeRole?: YearlyCommitteeRole;
        status?: YearlyCommitteeStatus;
      };
      const assignments = await listCommitteeAssignments({
        ...(q.ethiopianYear ? { ethiopianYear: Number(q.ethiopianYear) } : {}),
        ...(q.committeeRole ? { committeeRole: q.committeeRole } : {}),
        ...(q.status ? { status: q.status } : {}),
      });
      res.status(200).json({ assignments });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.post(
  '/committee',
  validateRequest({ body: YearlyCommitteeAssignSchema }),
  async (req, res, next) => {
    try {
      const assignment = await assignCommitteeMember(
        req.authUser!.id,
        req.body,
        req.ip,
      );
      res.status(201).json({ assignment });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.patch(
  '/committee/:id',
  validateRequest({
    params: UuidParamSchema,
    body: YearlyCommitteeStatusUpdateSchema,
  }),
  async (req, res, next) => {
    try {
      const assignment = await updateCommitteeAssignmentStatus(
        req.authUser!.id,
        String(req.params.id),
        req.body,
        req.ip,
      );
      res.status(200).json({ assignment });
    } catch (error) {
      next(error);
    }
  },
);

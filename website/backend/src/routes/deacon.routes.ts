import fs from 'node:fs';
import { Router } from 'express';
import { LiturgicalCategory, LiturgicalMediaType } from '@prisma/client';
import {
  DeaconMewachoSubmitSchema,
  EthiopianYearSchema,
  LiturgicalResourceQuerySchema,
  UpdateOwnProfileSchema,
  UuidParamSchema,
  normalizeDeaconProfileNames,
} from '@mahbere/shared';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../lib/errors.js';
import { authenticate, requireApproved } from '../middleware/auth.js';
import { resolveLibraryFilePath } from '../middleware/libraryUpload.js';
import {
  deleteReceiptFileSafe,
  handleOptionalReceiptUpload,
  resolveReceiptFilePath,
} from '../middleware/receiptUpload.js';
import { validateRequest } from '../middleware/validate.js';
import { recordAuditLog } from '../services/audit.service.js';
import { listZikrTeraEventsForUser } from '../services/zikrTera.service.js';
import {
  listDeaconMewacho,
  submitDeaconMewacho,
} from '../services/mewacho.service.js';

export const deaconRouter = Router();

deaconRouter.use(authenticate, requireApproved);

deaconRouter.get('/zikr-tera', async (req, res, next) => {
  try {
    const events = await listZikrTeraEventsForUser(
      req.authUser!.id,
      req.authUser!.role,
    );
    res.status(200).json({ events });
  } catch (error) {
    next(error);
  }
});

deaconRouter.patch(
  '/profile',
  validateRequest({ body: UpdateOwnProfileSchema }),
  async (req, res, next) => {
    try {
      const userId = req.authUser!.id;
      const body = req.body as {
        fullName?: string;
        fullNameAm?: string | null;
        title?: string | null;
        titleAm?: string | null;
        phone?: string | null;
        telegramNotificationsEnabled?: boolean;
        publicBio?: string | null;
        publicBioAm?: string | null;
      };

      const updated = await prisma.$transaction(async (tx) => {
        const existing = await tx.user.findUnique({
          where: { id: userId },
          select: {
            fullName: true,
            fullNameAm: true,
            title: true,
            titleAm: true,
            role: true,
          },
        });

        const mergedFullName = body.fullName ?? existing?.fullName ?? '';
        const mergedFullNameAm =
          body.fullNameAm !== undefined
            ? body.fullNameAm
            : (existing?.fullNameAm ?? null);
        const mergedTitle =
          body.title !== undefined
            ? body.title
            : body.titleAm !== undefined
              ? null
              : (existing?.title ?? null);
        const mergedTitleAm =
          body.titleAm !== undefined
            ? body.titleAm
            : body.title !== undefined
              ? null
              : (existing?.titleAm ?? null);

        const shouldNormalizeNames =
          body.fullName !== undefined ||
          body.fullNameAm !== undefined ||
          body.title !== undefined ||
          body.titleAm !== undefined;

        const normalizedNames = shouldNormalizeNames
          ? normalizeDeaconProfileNames({
              fullName: mergedFullName,
              fullNameAm: mergedFullNameAm,
              title: mergedTitle,
              titleAm: mergedTitleAm,
              role: existing?.role,
              stripExtraTitles: [existing?.title, existing?.titleAm],
            })
          : null;

        const user = await tx.user.update({
          where: { id: userId },
          data: {
            ...body,
            ...(normalizedNames
              ? {
                  fullName: normalizedNames.fullName,
                  fullNameAm: normalizedNames.fullNameAm,
                  title: normalizedNames.title,
                  titleAm: normalizedNames.titleAm,
                }
              : {}),
          },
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
            publicBio: true,
            publicBioAm: true,
          },
        });

        await recordAuditLog(
          {
            actorId: userId,
            action: 'DEACON_PROFILE_UPDATED',
            targetEntity: 'User',
            targetId: userId,
            metadata: { updatedFields: Object.keys(req.body) },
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

deaconRouter.get(
  '/library',
  validateRequest({ query: LiturgicalResourceQuerySchema }),
  async (req, res, next) => {
    try {
      const category = req.query.category as LiturgicalCategory | undefined;
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

      const resources = await prisma.liturgicalResource.findMany({
        where: {
          isPublished: true,
          ...(category ? { category } : {}),
          ...(q
            ? {
                OR: [
                  { titleAmharic: { contains: q, mode: 'insensitive' } },
                  { titleEnglish: { contains: q, mode: 'insensitive' } },
                  { description: { contains: q, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
        orderBy: [{ createdAt: 'desc' }],
        select: {
          id: true,
          titleAmharic: true,
          titleEnglish: true,
          description: true,
          category: true,
          mediaType: true,
          fileUrl: true,
          fileSizeBytes: true,
          mimeType: true,
          isPublished: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      res.status(200).json({ resources });
    } catch (error) {
      next(error);
    }
  },
);

deaconRouter.get(
  '/library/:id/file',
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const resource = await prisma.liturgicalResource.findUnique({
        where: { id },
      });

      if (
        !resource ||
        (!resource.isPublished && req.authUser!.role !== 'ADMIN')
      ) {
        throw new NotFoundError('Liturgical resource not found');
      }

      if (resource.mediaType === LiturgicalMediaType.EXTERNAL_LINK) {
        throw new BadRequestError(
          'External link resources cannot be streamed as local files',
        );
      }

      const filePath = resolveLibraryFilePath(resource.fileUrl);
      let stat: fs.Stats;
      try {
        stat = await fs.promises.stat(filePath);
      } catch {
        throw new NotFoundError('Uploaded resource file not found on server');
      }

      const fileSize = stat.size;
      const mimeType = resource.mimeType || 'application/octet-stream';
      const download = req.query.download === '1' || req.query.download === 'true';
      const safeName = `${resource.titleEnglish.replace(/[^a-zA-Z0-9._-]+/g, '_')}${filePath.slice(filePath.lastIndexOf('.'))}`;
      const disposition = download ? 'attachment' : 'inline';

      const rangeHeader = req.headers.range;
      if (rangeHeader) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
        if (!match) {
          res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
          return;
        }

        const start = match[1] ? Number(match[1]) : 0;
        const end = match[2]
          ? Math.min(Number(match[2]), fileSize - 1)
          : fileSize - 1;

        if (
          !Number.isInteger(start) ||
          !Number.isInteger(end) ||
          start < 0 ||
          start > end ||
          end >= fileSize
        ) {
          res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
          return;
        }

        const chunkSize = end - start + 1;
        res.status(206);
        res.set({
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(chunkSize),
          'Content-Type': mimeType,
          'Content-Disposition': `${disposition}; filename="${safeName}"`,
        });

        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }

      res.status(200);
      res.set({
        'Accept-Ranges': 'bytes',
        'Content-Length': String(fileSize),
        'Content-Type': mimeType,
        'Content-Disposition': `${disposition}; filename="${safeName}"`,
      });
      fs.createReadStream(filePath).pipe(res);
    } catch (error) {
      next(error);
    }
  },
);

deaconRouter.get(
  '/mewacho',
  validateRequest({
    query: z.object({
      ethiopianYear: z.coerce.number().pipe(EthiopianYearSchema).optional(),
    }),
  }),
  async (req, res, next) => {
    try {
      const year = req.query.ethiopianYear
        ? Number(req.query.ethiopianYear)
        : undefined;
      const result = await listDeaconMewacho(req.authUser!.id, year);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
);

deaconRouter.post(
  '/mewacho',
  handleOptionalReceiptUpload,
  async (req, res, next) => {
    const uploadedKey = req.file?.filename ?? null;
    try {
      const parsed = DeaconMewachoSubmitSchema.safeParse(req.body);
      if (!parsed.success) {
        if (uploadedKey) await deleteReceiptFileSafe(uploadedKey);
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request parameters',
            details: parsed.error.flatten().fieldErrors,
          },
        });
        return;
      }

      const contribution = await submitDeaconMewacho(
        req.authUser!.id,
        parsed.data,
        uploadedKey,
        req.ip,
      );
      res.status(201).json({ contribution });
    } catch (error) {
      if (uploadedKey) {
        await deleteReceiptFileSafe(uploadedKey);
      }
      next(error);
    }
  },
);

deaconRouter.get(
  '/mewacho/:id/receipt',
  validateRequest({ params: UuidParamSchema }),
  async (req, res, next) => {
    try {
      const row = await prisma.mewachoContribution.findUnique({
        where: { id: String(req.params.id) },
        select: { id: true, deaconId: true, receiptImageUrl: true },
      });
      if (!row || !row.receiptImageUrl) {
        throw new NotFoundError('Receipt attachment not found.');
      }
      if (
        row.deaconId !== req.authUser!.id &&
        req.authUser!.role !== 'ADMIN'
      ) {
        throw new ForbiddenError(
          'You may only view receipts for your own Mewacho submissions.',
        );
      }

      const filePath = resolveReceiptFilePath(row.receiptImageUrl);
      try {
        await fs.promises.access(filePath, fs.constants.R_OK);
      } catch {
        throw new NotFoundError('Receipt file not found on server.');
      }
      res.sendFile(filePath);
    } catch (error) {
      next(error);
    }
  },
);

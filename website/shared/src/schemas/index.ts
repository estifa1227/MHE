import { z } from 'zod';
import {
  ACCOUNT_STATUSES,
  ATTENDANCE_STATUSES,
  CONTENT_CATEGORIES,
  LITURGICAL_CATEGORIES,
  LITURGICAL_MEDIA_TYPES,
  MEWACHO_PAYMENT_METHODS,
  MEWACHO_STATUSES,
  ROLES,
  YEARLY_COMMITTEE_ROLES,
  YEARLY_COMMITTEE_STATUSES,
  ZIKR_TERA_STATUSES,
} from '../types/domain.js';

export const RoleSchema = z.enum(ROLES);
export const AccountStatusSchema = z.enum(ACCOUNT_STATUSES);
export const AttendanceStatusSchema = z.enum(ATTENDANCE_STATUSES);
export const ZikrTeraStatusSchema = z.enum(ZIKR_TERA_STATUSES);
export const ContentCategorySchema = z.enum(CONTENT_CATEGORIES);
export const MewachoPaymentMethodSchema = z.enum(MEWACHO_PAYMENT_METHODS);
export const MewachoStatusSchema = z.enum(MEWACHO_STATUSES);
export const YearlyCommitteeRoleSchema = z.enum(YEARLY_COMMITTEE_ROLES);
export const YearlyCommitteeStatusSchema = z.enum(YEARLY_COMMITTEE_STATUSES);
export const LiturgicalCategorySchema = z.enum(LITURGICAL_CATEGORIES);
export const LiturgicalMediaTypeSchema = z.enum(LITURGICAL_MEDIA_TYPES);

export const EthiopianYearSchema = z.number().int().min(1900).max(2200);
export const EthiopianStandardMonthSchema = z.number().int().min(1).max(12);
export const EthiopianMonthSchema = z.number().int().min(1).max(13);

export const ZikrTeraCreateSchema = z.object({
  ethiopianYear: EthiopianYearSchema,
  ethiopianMonth: EthiopianStandardMonthSchema,
  notes: z.string().trim().max(1000).optional(),
});

export const ZikrTeraAssignmentSchema = z.object({
  deaconIds: z
    .array(z.string().uuid('Each deacon ID must be a valid UUID'))
    .length(3, 'Exactly 3 approved deacons must be assigned to a Zikr Tera')
    .refine(
      (ids) => new Set(ids).size === 3,
      'Assigned deacons must be 3 distinct individuals',
    ),
  confirm: z.boolean().default(true),
  notes: z.string().trim().max(1000).optional(),
});

export const AttendanceRecordInputSchema = z.object({
  deaconId: z.string().uuid(),
  status: AttendanceStatusSchema,
  notes: z.string().trim().max(500).optional(),
});

export const BulkAttendanceSchema = z.object({
  zikrTeraId: z.string().uuid(),
  records: z.array(AttendanceRecordInputSchema).min(1),
});

export const AttendanceBatchUpsertSchema = z.object({
  records: z.array(AttendanceRecordInputSchema).min(1),
});

export const ZikrTeraStatusUpdateSchema = z.object({
  status: ZikrTeraStatusSchema,
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const PrivateAnnouncementCreateSchema = z.object({
  titleEn: z.string().trim().min(2).max(200),
  titleAm: z.string().trim().min(2).max(200),
  bodyEn: z.string().trim().min(1).max(10000),
  bodyAm: z.string().trim().min(1).max(10000),
  isActive: z.boolean().default(true),
});

export const PrivateAnnouncementUpdateSchema =
  PrivateAnnouncementCreateSchema.partial();

export const SystemSettingUpdateSchema = z.object({
  value: z.unknown(),
  description: z.string().trim().max(500).optional(),
});

export const BotLinkAccountSchema = z.object({
  code: z.string().trim().min(6).max(32),
  telegramUserId: z.string().trim().regex(/^\d+$/, 'telegramUserId must be numeric'),
  chatId: z.string().trim().regex(/^-?\d+$/, 'chatId must be numeric'),
});

export const BotNotificationReportSchema = z.object({
  reports: z
    .array(
      z.object({
        userId: z.string().uuid(),
        zikrTeraId: z.string().uuid().nullable().optional(),
        type: z.enum([
          'ZIKR_TERA_ASSIGNMENT',
          'ZIKR_TERA_REMINDER',
          'ZIKR_TERA_ANNOUNCEMENT',
          'PRIVATE_ANNOUNCEMENT',
          'SYSTEM',
        ]),
        status: z.enum(['SENT', 'FAILED', 'SKIPPED_UNLINKED']),
        messagePreview: z.string().trim().max(500).optional(),
        errorReason: z.string().trim().max(500).nullable().optional(),
      }),
    )
    .min(1),
});

export const MewachoUpsertSchema = z.object({
  deaconId: z.string().uuid('Valid deacon ID is required'),
  ethiopianYear: EthiopianYearSchema,
  ethiopianMonth: EthiopianMonthSchema,
  amount: z.coerce.number().min(0, 'Amount cannot be negative').max(1_000_000),
  currency: z.string().trim().min(1).max(10).default('ETB'),
  paymentMethod: MewachoPaymentMethodSchema.default('CASH'),
  transactionRef: z.string().trim().max(120).nullable().optional(),
  status: MewachoStatusSchema,
  paidAt: z.string().datetime().nullable().optional(),
  receiptNumber: z.string().trim().max(100).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const MewachoUpdateSchema = MewachoUpsertSchema.partial().omit({
  deaconId: true,
});

export const DeaconMewachoSubmitSchema = z
  .object({
    ethiopianYear: z.coerce.number().pipe(EthiopianYearSchema),
    ethiopianMonth: z.coerce.number().pipe(EthiopianStandardMonthSchema),
    amountEtb: z.coerce
      .number()
      .positive('Contribution amount must be greater than 0')
      .max(1_000_000, 'Contribution amount is too large'),
    paymentMethod: MewachoPaymentMethodSchema,
    transactionRef: z.string().trim().max(120).nullable().optional(),
    paidAt: z.string().datetime().nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
    receiptObjectKey: z.string().trim().max(200).optional(),
  })
  .superRefine((data, ctx) => {
    const ref = data.transactionRef?.trim() ?? '';
    if (data.paymentMethod !== 'CASH' && ref.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['transactionRef'],
        message:
          'Transaction reference / receipt ID (at least 3 characters) is required for digital & bank transfers.',
      });
    }
  });

export const AdminFinanceRecordSchema = z
  .object({
    userId: z.string().uuid('Valid member ID is required'),
    ethiopianYear: z.coerce.number().pipe(EthiopianYearSchema),
    ethiopianMonth: z.coerce.number().pipe(EthiopianStandardMonthSchema),
    amountEtb: z.coerce
      .number()
      .positive('Contribution amount must be greater than 0')
      .max(1_000_000),
    paymentMethod: MewachoPaymentMethodSchema,
    transactionRef: z.string().trim().max(120).nullable().optional(),
    status: z
      .enum(['VERIFIED', 'PENDING_VERIFICATION', 'REJECTED'])
      .default('VERIFIED'),
    paidAt: z.string().datetime().nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
    receiptObjectKey: z.string().trim().max(200).optional(),
  })
  .superRefine((data, ctx) => {
    const ref = data.transactionRef?.trim() ?? '';
    if (data.paymentMethod !== 'CASH' && ref.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['transactionRef'],
        message:
          'Transaction reference / receipt ID is required for digital & bank transfers.',
      });
    }
  });

export const AdminFinanceVerifySchema = z.object({
  action: z.enum(['VERIFY', 'REJECT']),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const AdminFinanceReportQuerySchema = z.object({
  ethiopianYear: z.coerce.number().pipe(EthiopianYearSchema).optional(),
  ethiopianMonth: z.coerce.number().pipe(EthiopianStandardMonthSchema).optional(),
  paymentMethod: MewachoPaymentMethodSchema.optional(),
  status: MewachoStatusSchema.optional(),
  userId: z.string().uuid().optional(),
});

export const MewachoSettingsUpdateSchema = z.object({
  mewachoDueEthiopianDay: z.coerce.number().int().min(1).max(30),
  mewachoMonthlyAmountEtb: z.coerce.number().int().min(1).max(1_000_000),
  mewachoReminderEnabled: z.boolean(),
});

export const MewachoUnpaidQuerySchema = z.object({
  ethiopianYear: z.coerce.number().pipe(EthiopianYearSchema).optional(),
  ethiopianMonth: z.coerce.number().pipe(EthiopianStandardMonthSchema).optional(),
});

export const MewachoSendRemindersSchema = z.object({
  ethiopianYear: z.coerce.number().pipe(EthiopianYearSchema).optional(),
  ethiopianMonth: z.coerce.number().pipe(EthiopianStandardMonthSchema).optional(),
  targetUserId: z.string().uuid().optional(),
});

export const YearlyCommitteeAssignSchema = z.object({
  userId: z.string().uuid('Valid member ID is required'),
  ethiopianYear: z.coerce.number().pipe(EthiopianYearSchema),
  committeeRole: YearlyCommitteeRoleSchema,
  notes: z.string().trim().max(500).nullable().optional(),
});

export const YearlyCommitteeStatusUpdateSchema = z.object({
  status: YearlyCommitteeStatusSchema,
  notes: z.string().trim().max(500).nullable().optional(),
});

export const YearlyCommitteeQuerySchema = z.object({
  ethiopianYear: z.coerce.number().pipe(EthiopianYearSchema).optional(),
  committeeRole: YearlyCommitteeRoleSchema.optional(),
  status: YearlyCommitteeStatusSchema.optional(),
});

const optionalHttpUrlSchema = z
  .string()
  .trim()
  .max(300)
  .default('')
  .refine(
    (val) => val === '' || /^https?:\/\/.+/i.test(val),
    'Must be empty or a valid http(s):// URL',
  );

export const SiteIdentitySchema = z.object({
  siteNameEn: z.string().trim().max(160).default(''),
  siteNameAm: z.string().trim().max(160).default(''),
  subtitleEn: z.string().trim().max(240).default(''),
  subtitleAm: z.string().trim().max(240).default(''),
  heroBadgeEn: z.string().trim().max(200).default(''),
  heroBadgeAm: z.string().trim().max(200).default(''),
  heroTitleEn: z.string().trim().max(200).default(''),
  heroTitleAm: z.string().trim().max(200).default(''),
  heroSubtitleEn: z.string().trim().max(1000).default(''),
  heroSubtitleAm: z.string().trim().max(1000).default(''),
  emblemTitleAm: z.string().trim().max(160).default(''),
  emblemTitleEn: z.string().trim().max(160).default(''),
  emblemQuoteEn: z.string().trim().max(400).default(''),
  emblemQuoteAm: z.string().trim().max(400).default(''),
  contactLocationEn: z.string().trim().max(240).default(''),
  contactLocationAm: z.string().trim().max(240).default(''),
  contactEmail: z.string().trim().max(160).default(''),
  contactPhone: z.string().trim().max(60).default(''),
  telegramUrl: optionalHttpUrlSchema,
  facebookUrl: optionalHttpUrlSchema,
  youtubeUrl: optionalHttpUrlSchema,
  footerTaglineEn: z.string().trim().max(400).default(''),
  footerTaglineAm: z.string().trim().max(400).default(''),
});

export const LiturgicalResourceMetadataSchema = z.object({
  titleAmharic: z.string().trim().min(1, 'Amharic title is required').max(200),
  titleEnglish: z.string().trim().min(1, 'English title is required').max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  category: LiturgicalCategorySchema,
  mediaType: LiturgicalMediaTypeSchema.optional(),
  externalUrl: z.string().trim().url('Must be a valid URL').max(500).optional(),
  objectKey: z.string().trim().max(200).optional(),
  isPublished: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => (typeof v === 'string' ? v === 'true' : v))
    .default(true),
});

export const PresignUploadRequestSchema = z.object({
  mimeType: z.string().trim().min(1, 'MIME type is required').max(120),
  fileSizeBytes: z.coerce
    .number()
    .int()
    .positive('File size must be greater than 0'),
});

export const LiturgicalResourceUpdateSchema = z.object({
  titleAmharic: z.string().trim().min(1).max(200).optional(),
  titleEnglish: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  category: LiturgicalCategorySchema.optional(),
  isPublished: z.boolean().optional(),
});

export const LiturgicalResourceQuerySchema = z.object({
  category: LiturgicalCategorySchema.optional(),
  q: z.string().trim().max(120).optional(),
});

export const DailyLiturgicalQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(13).optional(),
  day: z.coerce.number().int().min(1).max(30).optional(),
  year: z.coerce.number().int().min(1900).max(2200).optional(),
});

export const DailyLiturgicalUpsertSchema = z.object({
  ethiopianMonth: EthiopianMonthSchema,
  ethiopianDay: z.number().int().min(1).max(30),
  ethiopianYear: EthiopianYearSchema.nullable().optional(),
  metasebiyaAmharic: z.string().trim().min(1, 'Metasebiya is required').max(1000),
  misbakGeEz: z.string().trim().max(1500).default(''),
  misbakAmharic: z.string().trim().max(1500).default(''),
  synaxariumTitle: z.string().trim().max(300).default(''),
  synaxariumSummary: z.string().trim().max(10000).default(''),
});

export const DailyLiturgicalBulkUpsertSchema = z.object({
  readings: z.array(DailyLiturgicalUpsertSchema).min(1).max(100),
});

export const RegisterSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters'),
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  fullNameAm: z.string().trim().min(2).max(120).optional(),
  title: z.string().trim().min(1).max(60).optional(),
  titleAm: z.string().trim().min(1).max(60).optional(),
  phone: z
    .string()
    .trim()
    .min(7, 'Valid phone number is required')
    .max(25)
    .optional(),
  serviceStartYear: z.number().int().min(1950).max(2100).optional(),
});

export const LoginSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(1, 'Password is required').max(128),
});

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128, 'New password must be at most 128 characters'),
});

export const UpdateOwnProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  fullNameAm: z.string().trim().min(2).max(120).nullable().optional(),
  title: z.string().trim().min(1).max(60).nullable().optional(),
  titleAm: z.string().trim().min(1).max(60).nullable().optional(),
  phone: z.string().trim().min(7).max(25).nullable().optional(),
  telegramNotificationsEnabled: z.boolean().optional(),
  publicBio: z.string().trim().max(2000).nullable().optional(),
  publicBioAm: z.string().trim().max(2000).nullable().optional(),
});

export const UuidParamSchema = z.object({
  id: z.string().uuid('Invalid UUID identifier'),
});

export const AdminReviewDeaconSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT', 'SUSPEND']),
  role: z.enum(['DEACON', 'ATTENDANCE_OFFICER', 'ADMIN']).optional(),
});

export const AdminDeaconCurationSchema = z.object({
  isPublicProfileVisible: z.boolean().optional(),
  title: z.string().trim().min(1).max(60).nullable().optional(),
  titleAm: z.string().trim().min(1).max(60).nullable().optional(),
  publicTitle: z.string().trim().max(150).nullable().optional(),
  publicTitleAm: z.string().trim().max(150).nullable().optional(),
  publicBio: z.string().trim().max(2000).nullable().optional(),
  publicBioAm: z.string().trim().max(2000).nullable().optional(),
  publicAchievements: z.string().trim().max(2000).nullable().optional(),
  publicAchievementsAm: z.string().trim().max(2000).nullable().optional(),
  avatarUrl: z.string().trim().url().max(500).nullable().optional(),
  serviceStartYear: z.number().int().min(1950).max(2100).nullable().optional(),
});

export const PublicContentCreateSchema = z.object({
  category: ContentCategorySchema,
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, and hyphens only'),
  titleEn: z.string().trim().min(2).max(200),
  titleAm: z.string().trim().min(2).max(200),
  summaryEn: z.string().trim().max(500).nullable().optional(),
  summaryAm: z.string().trim().max(500).nullable().optional(),
  bodyEn: z.string().trim().min(1).max(20000),
  bodyAm: z.string().trim().min(1).max(20000),
  imageUrl: z.string().trim().url().max(500).nullable().optional(),
  isPublished: z.boolean().default(false),
  publishedAt: z.string().datetime().nullable().optional(),
  sortOrder: z.number().int().min(0).max(10000).default(0),
});

export const PublicContentUpdateSchema = PublicContentCreateSchema.partial();

export const PublicContentQuerySchema = z.object({
  category: ContentCategorySchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});



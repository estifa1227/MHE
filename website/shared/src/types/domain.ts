export const ROLES = [
  'PUBLIC',
  'PENDING_DEACON',
  'DEACON',
  'ATTENDANCE_OFFICER',
  'ADMIN',
] as const;

export type Role = (typeof ROLES)[number];

export const ACCOUNT_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'SUSPENDED',
] as const;

export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const ATTENDANCE_STATUSES = ['PRESENT', 'ABSENT', 'EXCUSED'] as const;

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const NOTIFICATION_DELIVERY_STATUSES = [
  'SENT',
  'FAILED',
  'SKIPPED_UNLINKED',
] as const;

export type NotificationDeliveryStatus =
  (typeof NOTIFICATION_DELIVERY_STATUSES)[number];

export const ZIKR_TERA_STATUSES = [
  'DRAFT',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
] as const;

export type ZikrTeraStatus = (typeof ZIKR_TERA_STATUSES)[number];

export const CONTENT_CATEGORIES = [
  'ABOUT',
  'MISSION',
  'ACTIVITY',
  'NEWS',
  'GALLERY',
] as const;

export type ContentCategory = (typeof CONTENT_CATEGORIES)[number];

export const MEWACHO_PAYMENT_METHODS = [
  'TELEBIRR',
  'CBE_BIRR',
  'CBE_BANK',
  'MPESA',
  'OTHER_BANK',
  'CASH',
] as const;

export type MewachoPaymentMethod = (typeof MEWACHO_PAYMENT_METHODS)[number];

export const DIGITAL_MEWACHO_METHODS: readonly MewachoPaymentMethod[] = [
  'TELEBIRR',
  'CBE_BIRR',
  'CBE_BANK',
  'MPESA',
  'OTHER_BANK',
];

export const MEWACHO_STATUSES = [
  'PENDING_VERIFICATION',
  'VERIFIED',
  'REJECTED',
  'PAID',
  'PENDING',
  'EXEMPT',
  'OVERDUE',
] as const;

export type MewachoStatus = (typeof MEWACHO_STATUSES)[number];

export const YEARLY_COMMITTEE_ROLES = [
  'FINANCE_CONTROLLER',
  'ATTENDANCE_CONTROLLER',
] as const;

export type YearlyCommitteeRole = (typeof YEARLY_COMMITTEE_ROLES)[number];

export const YEARLY_COMMITTEE_STATUSES = [
  'ACTIVE',
  'COMPLETED',
  'REVOKED',
] as const;

export type YearlyCommitteeStatus = (typeof YEARLY_COMMITTEE_STATUSES)[number];

export const LITURGICAL_CATEGORIES = [
  'METSAHFT',
  'ZEMA',
  'ZIK',
  'MEZMUR',
  'OTHER',
] as const;

export type LiturgicalCategory = (typeof LITURGICAL_CATEGORIES)[number];

export const LITURGICAL_MEDIA_TYPES = [
  'PDF',
  'AUDIO',
  'VIDEO',
  'EXTERNAL_LINK',
] as const;

export type LiturgicalMediaType = (typeof LITURGICAL_MEDIA_TYPES)[number];

export interface SiteIdentityConfig {
  siteNameEn: string;
  siteNameAm: string;
  subtitleEn: string;
  subtitleAm: string;
  heroBadgeEn: string;
  heroBadgeAm: string;
  heroTitleEn: string;
  heroTitleAm: string;
  heroSubtitleEn: string;
  heroSubtitleAm: string;
  emblemTitleAm: string;
  emblemTitleEn: string;
  emblemQuoteEn: string;
  emblemQuoteAm: string;
  contactLocationEn: string;
  contactLocationAm: string;
  contactEmail: string;
  contactPhone: string;
  telegramUrl?: string;
  facebookUrl?: string;
  youtubeUrl?: string;
  footerTaglineEn: string;
  footerTaglineAm: string;
}

export interface EthiopianDateValue {
  year: number;
  month: number;
  day: number;
}

export interface GregorianDateValue {
  year: number;
  month: number;
  day: number;
}

export interface ZikrTeraScheduleResult {
  ethiopianYear: number;
  ethiopianMonth: number;
  ethiopianMonthNameEn: string;
  ethiopianMonthNameAm: string;
  referenceDay: 17;
  referenceWeekday: number; // 0 = Sunday .. 6 = Saturday
  offsetDays: number; // 0..6
  scheduledEthiopianDate: EthiopianDateValue;
  scheduledGregorianDate: GregorianDateValue;
  gregorianIsoDate: string; // YYYY-MM-DD
  formattedEthiopianAm: string;
  formattedEthiopianEn: string;
  isEthiopianLeapYear: boolean;
}

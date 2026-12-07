import { ETHIOPIAN_MONTHS } from '../calendar/zikrTera.js';
import { MEWACHO_PAYMENT_METHOD_META } from '../finance/mewacho.js';
import type { MewachoPaymentMethod } from '../types/domain.js';

export type UiLanguage = 'en' | 'am';

const STATUS_LABELS: Record<string, { en: string; am: string }> = {
  PENDING: { en: 'Pending', am: 'በመጠባበቅ ላይ' },
  PENDING_VERIFICATION: {
    en: 'Pending Verification',
    am: 'ማረጋገጫ በመጠባበቅ ላይ',
  },
  VERIFIED: { en: 'Verified', am: 'ተረጋግጧል' },
  PAID: { en: 'Paid', am: 'ተከፍሏል' },
  REJECTED: { en: 'Rejected', am: 'ውድቅ ተደርጓል' },
  OVERDUE: { en: 'Overdue', am: 'ጊዜው አልፏል' },
  EXEMPT: { en: 'Exempt', am: 'ነፃ' },
  UNPAID: { en: 'Unpaid', am: 'ያልከፈለ' },
  APPROVED: { en: 'Approved', am: 'ጸድቋል' },
  SUSPENDED: { en: 'Suspended', am: 'ታግዷል' },
  DRAFT: { en: 'Draft', am: 'ረቂቅ' },
  CONFIRMED: { en: 'Confirmed', am: 'ተረጋግጧል' },
  COMPLETED: { en: 'Completed', am: 'ተጠናቋል' },
  CANCELLED: { en: 'Cancelled', am: 'ተሰርዟል' },
  ACTIVE: { en: 'Active', am: 'ንቁ' },
  REVOKED: { en: 'Revoked', am: 'ተነስቷል' },
  PRESENT: { en: 'Present', am: 'ተገኝቷል' },
  ABSENT: { en: 'Absent', am: 'ቀርቷል' },
  EXCUSED: { en: 'Excused', am: 'በፈቃድ' },
  SENT: { en: 'Sent', am: 'ተልኳል' },
  FAILED: { en: 'Failed', am: 'አልተሳካም' },
  SKIPPED_UNLINKED: { en: 'Unlinked', am: 'ያልተገናኘ' },
};

const ROLE_LABELS: Record<string, { en: string; am: string }> = {
  ADMIN: { en: 'Admin', am: 'አስተዳዳሪ' },
  DEACON: { en: 'Deacon', am: 'ዲያቆን' },
  PENDING_DEACON: { en: 'Pending Deacon', am: 'በመጠባበቅ ላይ ያለ ዲያቆን' },
  ATTENDANCE_OFFICER: { en: 'Attendance Officer', am: 'የክትትል ኃላፊ' },
  FINANCE_CONTROLLER: { en: 'Finance Controller', am: 'የገንዘብ ተቆጣጣሪ' },
  ATTENDANCE_CONTROLLER: {
    en: 'Attendance Controller',
    am: 'የክትትል ተቆጣጣሪ',
  },
  PUBLIC: { en: 'Visitor', am: 'ጎብኚ' },
};

export function formatDomainStatusLabel(status: string, lang: UiLanguage): string {
  const entry = STATUS_LABELS[status];
  if (entry) {
    return lang === 'am' ? entry.am : entry.en;
  }
  return status;
}

export function formatRoleLabel(role: string, lang: UiLanguage): string {
  const entry = ROLE_LABELS[role];
  if (entry) {
    return lang === 'am' ? entry.am : entry.en;
  }
  return role;
}

export function formatPaymentMethodLabel(
  method: MewachoPaymentMethod | string,
  lang: UiLanguage,
): string {
  const meta =
    MEWACHO_PAYMENT_METHOD_META[method as MewachoPaymentMethod];
  if (meta) {
    return lang === 'am' ? meta.labelAm : meta.labelEn;
  }
  return method;
}

export function formatEthiopianMonthName(
  month: number,
  lang: UiLanguage,
): string {
  const meta = ETHIOPIAN_MONTHS.find((m) => m.month === month);
  if (!meta) return lang === 'am' ? `ወር ${month}` : `Month ${month}`;
  return lang === 'am' ? meta.amharic : meta.english;
}

export function formatLocalizedEthiopianDate(
  params: {
    ethiopianYear: number;
    ethiopianMonth: number;
    ethiopianDay?: number;
  },
  lang: UiLanguage,
): string {
  const monthLabel = formatEthiopianMonthName(params.ethiopianMonth, lang);
  if (params.ethiopianDay !== undefined) {
    return lang === 'am'
      ? `${monthLabel} ${params.ethiopianDay} ${params.ethiopianYear} ዓ.ም.`
      : `${monthLabel} ${params.ethiopianDay}, ${params.ethiopianYear} E.C.`;
  }
  return lang === 'am'
    ? `${monthLabel} ${params.ethiopianYear} ዓ.ም.`
    : `${monthLabel} ${params.ethiopianYear} E.C.`;
}

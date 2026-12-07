import type { MewachoPaymentMethod, MewachoStatus } from '../types/domain.js';

export interface MewachoPaymentMethodMeta {
  method: MewachoPaymentMethod;
  labelEn: string;
  labelAm: string;
  requiresTransactionRef: boolean;
  refPlaceholder: string;
}

export const MEWACHO_PAYMENT_METHOD_META: Record<
  MewachoPaymentMethod,
  MewachoPaymentMethodMeta
> = {
  TELEBIRR: {
    method: 'TELEBIRR',
    labelEn: 'Telebirr',
    labelAm: 'ቴሌብር',
    requiresTransactionRef: true,
    refPlaceholder: 'e.g. BL93X8K2M1',
  },
  CBE_BIRR: {
    method: 'CBE_BIRR',
    labelEn: 'CBE Birr',
    labelAm: 'ሲቢኢ ብር',
    requiresTransactionRef: true,
    refPlaceholder: 'e.g. CBEB26119042',
  },
  CBE_BANK: {
    method: 'CBE_BANK',
    labelEn: 'CBE Bank Transfer',
    labelAm: 'የኢትዮጵያ ንግድ ባንክ (CBE)',
    requiresTransactionRef: true,
    refPlaceholder: 'e.g. FT26330ABC12',
  },
  MPESA: {
    method: 'MPESA',
    labelEn: 'M-PESA',
    labelAm: 'ኤም-ፔሳ (M-PESA)',
    requiresTransactionRef: true,
    refPlaceholder: 'e.g. MP261108XYZ',
  },
  OTHER_BANK: {
    method: 'OTHER_BANK',
    labelEn: 'Other Bank (Abyssinia / Awash / Dashen)',
    labelAm: 'ሌሎች ባንኮች (አቢሲኒያ / አዋሽ / ዳሽን)',
    requiresTransactionRef: true,
    refPlaceholder: 'Bank transaction / FT reference',
  },
  CASH: {
    method: 'CASH',
    labelEn: 'Cash',
    labelAm: 'በጥሬ ገንዘብ',
    requiresTransactionRef: false,
    refPlaceholder: 'Optional desk receipt number',
  },
};

export function etbToSantim(etb: number): number {
  if (!Number.isFinite(etb) || etb < 0) return 0;
  return Math.round(etb * 100);
}

export function santimToEtb(santim: number): number {
  if (!Number.isFinite(santim)) return 0;
  return Number((santim / 100).toFixed(2));
}

export function formatEtbFromSantim(santim: number): string {
  return santimToEtb(santim).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function isMewachoVerifiedStatus(status: MewachoStatus | string): boolean {
  return status === 'VERIFIED' || status === 'PAID';
}

export function isMewachoPendingStatus(status: MewachoStatus | string): boolean {
  return status === 'PENDING_VERIFICATION' || status === 'PENDING';
}

export function isMewachoSatisfiedStatus(status: MewachoStatus | string): boolean {
  return (
    isMewachoVerifiedStatus(status) ||
    isMewachoPendingStatus(status) ||
    status === 'EXEMPT'
  );
}

export const DEFAULT_MEWACHO_DUE_ETHIOPIAN_DAY = 17;
export const DEFAULT_MEWACHO_MONTHLY_AMOUNT_ETB = 250;
export const DEFAULT_MEWACHO_REMINDER_ENABLED = true;

export const MEWACHO_SETTING_KEYS = {
  dueDay: 'mewachoDueEthiopianDay',
  monthlyAmountEtb: 'mewachoMonthlyAmountEtb',
  reminderEnabled: 'mewachoReminderEnabled',
} as const;

export interface MewachoSettingsConfig {
  mewachoDueEthiopianDay: number;
  mewachoMonthlyAmountEtb: number;
  mewachoReminderEnabled: boolean;
}

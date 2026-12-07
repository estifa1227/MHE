import {
  AccountStatus,
  MewachoPaymentMethod,
  MewachoStatus,
  Prisma,
  Role,
} from '@prisma/client';
import {
  ETHIOPIAN_MONTHS,
  MEWACHO_PAYMENT_METHOD_META,
  MEWACHO_PAYMENT_METHODS,
  etbToSantim,
  formatDeaconName,
  formatIsoToEthiopian,
  getCurrentEthiopianDateInAddisAbaba,
  isMewachoPendingStatus,
  isMewachoVerifiedStatus,
  santimToEtb,
} from '@mahbere/shared';
import { prisma } from '../lib/prisma.js';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../lib/errors.js';
import { deleteStoredFileSafe } from './storage.service.js';
import { recordAuditLog } from './audit.service.js';

export function normalizeTransactionRef(
  paymentMethod: MewachoPaymentMethod,
  transactionRef?: string | null,
): string | null {
  const trimmed = transactionRef?.trim();
  if (!trimmed) {
    if (paymentMethod !== MewachoPaymentMethod.CASH) {
      throw new BadRequestError(
        'Transaction reference / receipt ID is required for non-cash payments.',
      );
    }
    return null;
  }
  return trimmed.toUpperCase();
}

export function resolveRowSantim(row: {
  amountInSantim?: number | null;
  amount: unknown;
}): number {
  if (typeof row.amountInSantim === 'number' && row.amountInSantim > 0) {
    return row.amountInSantim;
  }
  return etbToSantim(Number(row.amount ?? 0));
}

export function formatMewachoRow<
  T extends {
    id: string;
    deaconId: string;
    ethiopianYear: number;
    ethiopianMonth: number;
    amount: unknown;
    amountInSantim?: number | null;
    paymentMethod?: MewachoPaymentMethod;
    transactionRef?: string | null;
    receiptImageUrl?: string | null;
    paidAt: Date | null;
    verifiedAt?: Date | null;
    createdAt?: Date;
  },
>(row: T) {
  const monthMeta = ETHIOPIAN_MONTHS.find((m) => m.month === row.ethiopianMonth);
  const amountInSantim = resolveRowSantim(row);
  const amountEtb = santimToEtb(amountInSantim);
  const paymentMethod = row.paymentMethod ?? MewachoPaymentMethod.CASH;
  const methodMeta = MEWACHO_PAYMENT_METHOD_META[paymentMethod];

  return {
    ...row,
    userId: row.deaconId,
    amountInSantim,
    amountEtb,
    amount: amountEtb,
    paymentMethod,
    paymentMethodLabelEn: methodMeta.labelEn,
    paymentMethodLabelAm: methodMeta.labelAm,
    transactionRef: row.transactionRef ?? null,
    receiptImageUrl: row.receiptImageUrl ?? null,
    hasReceipt: Boolean(row.receiptImageUrl),
    ethiopianMonthNameEn: monthMeta?.english ?? '',
    ethiopianMonthNameAm: monthMeta?.amharic ?? '',
    paidAt: row.paidAt ? row.paidAt.toISOString() : null,
    verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : (row.createdAt ?? new Date().toISOString()),
  };
}

async function assertUniqueTransactionRef(
  tx: Prisma.TransactionClient,
  paymentMethod: MewachoPaymentMethod,
  transactionRef: string | null,
  excludeId?: string,
): Promise<void> {
  if (!transactionRef) return;

  const existing = await tx.mewachoContribution.findFirst({
    where: {
      paymentMethod,
      transactionRef: { equals: transactionRef, mode: 'insensitive' },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });

  if (existing) {
    throw new ConflictError(
      `Duplicate transaction reference "${transactionRef}" for ${MEWACHO_PAYMENT_METHOD_META[paymentMethod].labelEn}.`,
    );
  }
}

export async function listDeaconMewacho(
  deaconId: string,
  ethiopianYear?: number,
) {
  const currentEthYear =
    ethiopianYear ?? getCurrentEthiopianDateInAddisAbaba().year;
  const rows = await prisma.mewachoContribution.findMany({
    where: { deaconId },
    orderBy: [{ ethiopianYear: 'desc' }, { ethiopianMonth: 'desc' }],
  });

  const formatted = rows.map(formatMewachoRow);
  const verifiedRows = formatted.filter((r) => isMewachoVerifiedStatus(r.status));
  const pendingRows = formatted.filter((r) => isMewachoPendingStatus(r.status));
  const rejectedRows = formatted.filter((r) => r.status === 'REJECTED');

  const totalVerifiedSantim = verifiedRows.reduce(
    (sum, r) => sum + r.amountInSantim,
    0,
  );
  const totalPendingSantim = pendingRows.reduce(
    (sum, r) => sum + r.amountInSantim,
    0,
  );

  const yearRowsByMonth = new Map(
    formatted
      .filter((r) => r.ethiopianYear === currentEthYear)
      .map((r) => [r.ethiopianMonth, r]),
  );

  const monthlyChecklist = ETHIOPIAN_MONTHS.filter((m) => m.month <= 12).map(
    (m) => {
      const entry = yearRowsByMonth.get(m.month);
      return {
        ethiopianYear: currentEthYear,
        ethiopianMonth: m.month,
        monthNameEn: m.english,
        monthNameAm: m.amharic,
        status: entry ? entry.status : 'DUE',
        amountEtb: entry ? entry.amountEtb : 0,
        paymentMethod: entry?.paymentMethod ?? null,
        contributionId: entry?.id ?? null,
      };
    },
  );

  return {
    contributions: formatted,
    ethiopianYear: currentEthYear,
    monthlyChecklist,
    summary: {
      totalPaidAmount: santimToEtb(totalVerifiedSantim),
      totalVerifiedSantim,
      totalVerifiedEtb: santimToEtb(totalVerifiedSantim),
      totalPendingSantim,
      totalPendingEtb: santimToEtb(totalPendingSantim),
      currency: formatted[0]?.currency ?? 'ETB',
      paidCount: verifiedRows.length,
      pendingCount: pendingRows.length,
      rejectedCount: rejectedRows.length,
      overdueCount: formatted.filter((r) => r.status === 'OVERDUE').length,
      exemptCount: formatted.filter((r) => r.status === 'EXEMPT').length,
    },
  };
}

export async function submitDeaconMewacho(
  deaconId: string,
  input: {
    ethiopianYear: number;
    ethiopianMonth: number;
    amountEtb: number;
    paymentMethod: MewachoPaymentMethod;
    transactionRef?: string | null;
    paidAt?: string | null;
    notes?: string | null;
  },
  receiptFileKey?: string | null,
  ipAddress?: string,
) {
  const normalizedRef = normalizeTransactionRef(
    input.paymentMethod,
    input.transactionRef,
  );
  const amountInSantim = etbToSantim(input.amountEtb);
  if (amountInSantim <= 0) {
    throw new BadRequestError('Contribution amount must be greater than 0 ETB.');
  }
  const amountEtbDecimal = santimToEtb(amountInSantim);

  let previousReceiptToDelete: string | null = null;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existingMonth = await tx.mewachoContribution.findUnique({
        where: {
          deaconId_ethiopianYear_ethiopianMonth: {
            deaconId,
            ethiopianYear: input.ethiopianYear,
            ethiopianMonth: input.ethiopianMonth,
          },
        },
      });

      if (
        existingMonth &&
        (existingMonth.status === MewachoStatus.VERIFIED ||
          existingMonth.status === MewachoStatus.PAID ||
          existingMonth.status === MewachoStatus.PENDING_VERIFICATION)
      ) {
        throw new ConflictError(
          'A Mewacho payment for this Ethiopian month has already been submitted or verified.',
        );
      }

      await assertUniqueTransactionRef(
        tx,
        input.paymentMethod,
        normalizedRef,
        existingMonth?.id,
      );

      const previousReceipt = existingMonth?.receiptImageUrl;

      const record = existingMonth
        ? await tx.mewachoContribution.update({
            where: { id: existingMonth.id },
            data: {
              amount: amountEtbDecimal,
              amountInSantim,
              currency: 'ETB',
              paymentMethod: input.paymentMethod,
              transactionRef: normalizedRef,
              receiptNumber: normalizedRef,
              receiptImageUrl: receiptFileKey ?? existingMonth.receiptImageUrl,
              status: MewachoStatus.PENDING_VERIFICATION,
              paidAt: input.paidAt ? new Date(input.paidAt) : new Date(),
              verifiedAt: null,
              verifiedById: null,
              notes: input.notes ?? null,
              updatedById: deaconId,
            },
          })
        : await tx.mewachoContribution.create({
            data: {
              deaconId,
              ethiopianYear: input.ethiopianYear,
              ethiopianMonth: input.ethiopianMonth,
              amount: amountEtbDecimal,
              amountInSantim,
              currency: 'ETB',
              paymentMethod: input.paymentMethod,
              transactionRef: normalizedRef,
              receiptNumber: normalizedRef,
              receiptImageUrl: receiptFileKey ?? null,
              status: MewachoStatus.PENDING_VERIFICATION,
              paidAt: input.paidAt ? new Date(input.paidAt) : new Date(),
              notes: input.notes ?? null,
              recordedById: deaconId,
            },
          });

      if (receiptFileKey && previousReceipt && previousReceipt !== receiptFileKey) {
        previousReceiptToDelete = previousReceipt;
      }

      await recordAuditLog(
        {
          actorId: deaconId,
          action: 'MEWACHO_SUBMITTED',
          targetEntity: 'MewachoContribution',
          targetId: record.id,
          metadata: {
            ethiopianYear: input.ethiopianYear,
            ethiopianMonth: input.ethiopianMonth,
            amountInSantim,
            paymentMethod: input.paymentMethod,
            transactionRef: normalizedRef,
          },
          ipAddress,
        },
        tx,
      );

      return formatMewachoRow(record);
    });

    if (previousReceiptToDelete) {
      await deleteStoredFileSafe('receipts', previousReceiptToDelete);
    }

    return result;
  } catch (error) {
    if (receiptFileKey) {
      await deleteStoredFileSafe('receipts', receiptFileKey);
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictError(
        'This transaction reference has already been submitted for this payment method.',
      );
    }
    throw error;
  }
}

export async function adminRecordFinanceContribution(
  actorId: string,
  input: {
    userId: string;
    ethiopianYear: number;
    ethiopianMonth: number;
    amountEtb: number;
    paymentMethod: MewachoPaymentMethod;
    transactionRef?: string | null;
    status: 'VERIFIED' | 'PENDING_VERIFICATION' | 'REJECTED';
    paidAt?: string | null;
    notes?: string | null;
  },
  ipAddress?: string,
) {
  const member = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { id: true, status: true },
  });
  if (!member || member.status !== AccountStatus.APPROVED) {
    throw new BadRequestError(
      'Contributions can only be recorded for APPROVED members.',
    );
  }

  const normalizedRef = normalizeTransactionRef(
    input.paymentMethod,
    input.transactionRef,
  );
  const amountInSantim = etbToSantim(input.amountEtb);
  const amountEtbDecimal = santimToEtb(amountInSantim);
  const now = new Date();
  const isVerified = input.status === 'VERIFIED';
  const effectivePaidAt = input.paidAt ? new Date(input.paidAt) : isVerified ? now : null;

  let previousReceiptToDelete: string | null = null;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.mewachoContribution.findUnique({
        where: {
          deaconId_ethiopianYear_ethiopianMonth: {
            deaconId: input.userId,
            ethiopianYear: input.ethiopianYear,
            ethiopianMonth: input.ethiopianMonth,
          },
        },
        select: { id: true },
      });

      await assertUniqueTransactionRef(
        tx,
        input.paymentMethod,
        normalizedRef,
        existing?.id,
      );

      const record = await tx.mewachoContribution.upsert({
        where: {
          deaconId_ethiopianYear_ethiopianMonth: {
            deaconId: input.userId,
            ethiopianYear: input.ethiopianYear,
            ethiopianMonth: input.ethiopianMonth,
          },
        },
        create: {
          deaconId: input.userId,
          ethiopianYear: input.ethiopianYear,
          ethiopianMonth: input.ethiopianMonth,
          amount: amountEtbDecimal,
          amountInSantim,
          currency: 'ETB',
          paymentMethod: input.paymentMethod,
          transactionRef: normalizedRef,
          receiptNumber: normalizedRef,
          status: input.status,
          paidAt: effectivePaidAt,
          verifiedById: isVerified ? actorId : null,
          verifiedAt: isVerified ? now : null,
          notes: input.notes ?? null,
          recordedById: actorId,
        },
        update: {
          amount: amountEtbDecimal,
          amountInSantim,
          paymentMethod: input.paymentMethod,
          transactionRef: normalizedRef,
          receiptNumber: normalizedRef,
          status: input.status,
          paidAt: effectivePaidAt,
          verifiedById: isVerified ? actorId : null,
          verifiedAt: isVerified ? now : null,
          notes: input.notes ?? null,
          updatedById: actorId,
        },
        include: {
          deacon: {
            select: {
              id: true,
              fullName: true,
              fullNameAm: true,
              title: true,
              titleAm: true,
              role: true,
              email: true,
            },
          },
          verifiedBy: {
            select: { id: true, fullName: true, fullNameAm: true, title: true, titleAm: true, role: true },
          },
        },
      });

      await recordAuditLog(
        {
          actorId,
          action: 'MEWACHO_ADMIN_RECORDED',
          targetEntity: 'MewachoContribution',
          targetId: record.id,
          metadata: {
            userId: input.userId,
            ethiopianYear: input.ethiopianYear,
            ethiopianMonth: input.ethiopianMonth,
            amountInSantim,
            paymentMethod: input.paymentMethod,
            transactionRef: normalizedRef,
            status: input.status,
          },
          ipAddress,
        },
        tx,
      );

      return formatMewachoRow(record);
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictError(
        'This transaction reference has already been submitted for this payment method.',
      );
    }
    throw error;
  }
}

export async function adminVerifyFinanceContribution(
  actorId: string,
  contributionId: string,
  action: 'VERIFY' | 'REJECT',
  notes?: string | null,
  ipAddress?: string,
) {
  const existing = await prisma.mewachoContribution.findUnique({
    where: { id: contributionId },
  });
  if (!existing) {
    throw new NotFoundError('Mewacho contribution record not found.');
  }

  const now = new Date();
  const nextStatus =
    action === 'VERIFY' ? MewachoStatus.VERIFIED : MewachoStatus.REJECTED;

  const updated = await prisma.$transaction(async (tx) => {
    const record = await tx.mewachoContribution.update({
      where: { id: contributionId },
      data: {
        status: nextStatus,
        verifiedById: actorId,
        verifiedAt: now,
        paidAt: action === 'VERIFY' ? (existing.paidAt ?? now) : null,
        ...(notes !== undefined ? { notes } : {}),
        updatedById: actorId,
      },
      include: {
        deacon: {
          select: {
            id: true,
            fullName: true,
            fullNameAm: true,
            title: true,
            titleAm: true,
            role: true,
            email: true,
          },
        },
        verifiedBy: {
          select: { id: true, fullName: true, fullNameAm: true, title: true, titleAm: true, role: true },
        },
      },
    });

    await recordAuditLog(
      {
        actorId,
        action: action === 'VERIFY' ? 'MEWACHO_VERIFIED' : 'MEWACHO_REJECTED',
        targetEntity: 'MewachoContribution',
        targetId: contributionId,
        metadata: {
          previousStatus: existing.status,
          newStatus: nextStatus,
          amountInSantim: resolveRowSantim(existing),
          paymentMethod: existing.paymentMethod,
          transactionRef: existing.transactionRef,
          notes: notes ?? null,
        },
        ipAddress,
      },
      tx,
    );

    return record;
  });

  return formatMewachoRow(updated);
}

export interface FinanceReportFilters {
  ethiopianYear?: number;
  ethiopianMonth?: number;
  paymentMethod?: MewachoPaymentMethod;
  status?: MewachoStatus;
}

export async function buildFinancialReport(filters: FinanceReportFilters) {
  const where: Prisma.MewachoContributionWhereInput = {
    ...(filters.ethiopianYear ? { ethiopianYear: filters.ethiopianYear } : {}),
    ...(filters.ethiopianMonth
      ? { ethiopianMonth: filters.ethiopianMonth }
      : {}),
    ...(filters.paymentMethod ? { paymentMethod: filters.paymentMethod } : {}),
  };

  const [rows, totalApprovedMembers] = await Promise.all([
    prisma.mewachoContribution.findMany({
      where,
      orderBy: [{ ethiopianYear: 'desc' }, { ethiopianMonth: 'desc' }],
      include: {
        deacon: {
          select: {
            id: true,
            fullName: true,
            fullNameAm: true,
            title: true,
            titleAm: true,
            role: true,
            email: true,
          },
        },
      },
    }),
    prisma.user.count({
      where: {
        status: AccountStatus.APPROVED,
        role: { in: [Role.DEACON, Role.ATTENDANCE_OFFICER, Role.ADMIN] },
      },
    }),
  ]);

  let totalVerifiedSantim = 0;
  let verifiedCount = 0;
  let totalPendingSantim = 0;
  let pendingCount = 0;
  let totalRejectedSantim = 0;
  let rejectedCount = 0;

  const channelMap = new Map<
    MewachoPaymentMethod,
    {
      verifiedCount: number;
      verifiedSantim: number;
      pendingCount: number;
      pendingSantim: number;
      rejectedCount: number;
    }
  >();
  for (const method of MEWACHO_PAYMENT_METHODS) {
    channelMap.set(method, {
      verifiedCount: 0,
      verifiedSantim: 0,
      pendingCount: 0,
      pendingSantim: 0,
      rejectedCount: 0,
    });
  }

  const monthMap = new Map<
    number,
    {
      verifiedCount: number;
      verifiedSantim: number;
      pendingCount: number;
      pendingSantim: number;
      paidDeacons: Set<string>;
    }
  >();
  for (let m = 1; m <= 12; m += 1) {
    monthMap.set(m, {
      verifiedCount: 0,
      verifiedSantim: 0,
      pendingCount: 0,
      pendingSantim: 0,
      paidDeacons: new Set<string>(),
    });
  }

  const paidMemberSet = new Set<string>();
  const pendingMemberSet = new Set<string>();

  for (const row of rows) {
    const santim = resolveRowSantim(row);
    const method = row.paymentMethod ?? MewachoPaymentMethod.CASH;
    const channelStats = channelMap.get(method)!;
    const monthStats = monthMap.get(row.ethiopianMonth);

    if (isMewachoVerifiedStatus(row.status)) {
      totalVerifiedSantim += santim;
      verifiedCount += 1;
      channelStats.verifiedCount += 1;
      channelStats.verifiedSantim += santim;
      paidMemberSet.add(row.deaconId);
      if (monthStats) {
        monthStats.verifiedCount += 1;
        monthStats.verifiedSantim += santim;
        monthStats.paidDeacons.add(row.deaconId);
      }
    } else if (isMewachoPendingStatus(row.status)) {
      totalPendingSantim += santim;
      pendingCount += 1;
      channelStats.pendingCount += 1;
      channelStats.pendingSantim += santim;
      pendingMemberSet.add(row.deaconId);
      if (monthStats) {
        monthStats.pendingCount += 1;
        monthStats.pendingSantim += santim;
      }
    } else if (row.status === MewachoStatus.REJECTED) {
      totalRejectedSantim += santim;
      rejectedCount += 1;
      channelStats.rejectedCount += 1;
    }
  }

  const channelBreakdown = MEWACHO_PAYMENT_METHODS.map((method) => {
    const meta = MEWACHO_PAYMENT_METHOD_META[method];
    const s = channelMap.get(method)!;
    const sharePercent =
      totalVerifiedSantim > 0
        ? Number(((s.verifiedSantim / totalVerifiedSantim) * 100).toFixed(1))
        : 0;
    return {
      paymentMethod: method,
      labelEn: meta.labelEn,
      labelAm: meta.labelAm,
      verifiedCount: s.verifiedCount,
      verifiedSantim: s.verifiedSantim,
      verifiedEtb: santimToEtb(s.verifiedSantim),
      pendingCount: s.pendingCount,
      pendingSantim: s.pendingSantim,
      pendingEtb: santimToEtb(s.pendingSantim),
      rejectedCount: s.rejectedCount,
      sharePercent,
    };
  });

  const telebirrTotalSantim = channelMap.get('TELEBIRR')!.verifiedSantim;
  const cbeTotalSantim =
    channelMap.get('CBE_BIRR')!.verifiedSantim +
    channelMap.get('CBE_BANK')!.verifiedSantim;
  const mpesaTotalSantim = channelMap.get('MPESA')!.verifiedSantim;
  const otherBankTotalSantim = channelMap.get('OTHER_BANK')!.verifiedSantim;
  const cashTotalSantim = channelMap.get('CASH')!.verifiedSantim;

  const monthlyTrend = ETHIOPIAN_MONTHS.filter((m) => m.month <= 12).map(
    (m) => {
      const stats = monthMap.get(m.month)!;
      const paidMembers = stats.paidDeacons.size;
      const unpaidMembers = Math.max(0, totalApprovedMembers - paidMembers);
      return {
        ethiopianMonth: m.month,
        monthNameEn: m.english,
        monthNameAm: m.amharic,
        verifiedCount: stats.verifiedCount,
        verifiedSantim: stats.verifiedSantim,
        verifiedEtb: santimToEtb(stats.verifiedSantim),
        pendingCount: stats.pendingCount,
        pendingSantim: stats.pendingSantim,
        pendingEtb: santimToEtb(stats.pendingSantim),
        paidMembersCount: paidMembers,
        unpaidMembersCount: unpaidMembers,
      };
    },
  );

  const paidMembersCount = paidMemberSet.size;
  const unpaidMembersCount = Math.max(0, totalApprovedMembers - paidMembersCount);
  const compliancePercent =
    totalApprovedMembers > 0
      ? Number(((paidMembersCount / totalApprovedMembers) * 100).toFixed(1))
      : 0;

  return {
    filters,
    summary: {
      currency: 'ETB',
      totalVerifiedSantim,
      totalVerifiedEtb: santimToEtb(totalVerifiedSantim),
      verifiedCount,
      totalPendingSantim,
      totalPendingEtb: santimToEtb(totalPendingSantim),
      pendingCount,
      totalRejectedSantim,
      totalRejectedEtb: santimToEtb(totalRejectedSantim),
      rejectedCount,
      telebirrTotalSantim,
      telebirrTotalEtb: santimToEtb(telebirrTotalSantim),
      cbeTotalSantim,
      cbeTotalEtb: santimToEtb(cbeTotalSantim),
      mpesaTotalSantim,
      mpesaTotalEtb: santimToEtb(mpesaTotalSantim),
      otherBankTotalSantim,
      otherBankTotalEtb: santimToEtb(otherBankTotalSantim),
      cashTotalSantim,
      cashTotalEtb: santimToEtb(cashTotalSantim),
    },
    channelBreakdown,
    monthlyTrend,
    memberCompliance: {
      totalApprovedMembers,
      paidMembersCount,
      pendingMembersCount: pendingMemberSet.size,
      unpaidMembersCount,
      compliancePercent,
    },
  };
}

function escapeCsvCell(raw: string | number | null | undefined): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export async function buildFinancialReportCsv(filters: FinanceReportFilters) {
  const where: Prisma.MewachoContributionWhereInput = {
    ...(filters.ethiopianYear ? { ethiopianYear: filters.ethiopianYear } : {}),
    ...(filters.ethiopianMonth
      ? { ethiopianMonth: filters.ethiopianMonth }
      : {}),
    ...(filters.paymentMethod ? { paymentMethod: filters.paymentMethod } : {}),
    ...(filters.status ? { status: filters.status } : {}),
  };

  const rows = await prisma.mewachoContribution.findMany({
    where,
    orderBy: [
      { ethiopianYear: 'desc' },
      { ethiopianMonth: 'desc' },
      { createdAt: 'desc' },
    ],
    include: {
      deacon: {
        select: {
          fullName: true,
          fullNameAm: true,
          title: true,
          titleAm: true,
          role: true,
          email: true,
        },
      },
      verifiedBy: {
        select: { fullName: true, fullNameAm: true, title: true, titleAm: true, role: true },
      },
    },
  });

  const headers = [
    'Member Name (EN)',
    'Member Name (AM)',
    'Email',
    'Ethiopian Year',
    'Ethiopian Month (EN)',
    'Ethiopian Month (AM)',
    'Payment Method',
    'Transaction Reference',
    'Amount (ETB)',
    'Amount (Santim)',
    'Status',
    'Paid Date (E.C.)',
    'Verified By',
    'Verified At (E.C.)',
    'Notes',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const row of rows) {
    const f = formatMewachoRow(row);
    const formattedDeaconEn = formatDeaconName(
      row.deacon.fullName,
      row.deacon.fullNameAm,
      {
        title: row.deacon.title,
        titleAm: row.deacon.titleAm,
        role: row.deacon.role,
        lang: 'en',
      },
    );
    const formattedDeaconAm = row.deacon.fullNameAm
      ? formatDeaconName(row.deacon.fullName, row.deacon.fullNameAm, {
          title: row.deacon.title,
          titleAm: row.deacon.titleAm,
          role: row.deacon.role,
          lang: 'am',
        })
      : '';
    const formattedVerifier = row.verifiedBy
      ? formatDeaconName(
          row.verifiedBy.fullName,
          row.verifiedBy.fullNameAm,
          {
            title: row.verifiedBy.title,
            titleAm: row.verifiedBy.titleAm,
            role: row.verifiedBy.role,
            lang: 'en',
          },
        )
      : '';

    lines.push(
      [
        formattedDeaconEn,
        formattedDeaconAm,
        row.deacon.email,
        f.ethiopianYear,
        f.ethiopianMonthNameEn,
        f.ethiopianMonthNameAm,
        f.paymentMethodLabelEn,
        f.transactionRef ?? '',
        f.amountEtb.toFixed(2),
        f.amountInSantim,
        f.status,
        f.paidAt ? formatIsoToEthiopian(f.paidAt, 'en') : '',
        formattedVerifier,
        f.verifiedAt ? formatIsoToEthiopian(f.verifiedAt, 'en') : '',
        f.notes ?? '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Check,
  Coins,
  Download,
  Eye,
  Plus,
  Printer,
  Send,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  ETHIOPIAN_MONTHS,
  MEWACHO_PAYMENT_METHOD_META,
  MEWACHO_PAYMENT_METHODS,
  ethiopianPartsToIso,
  formatDeaconName,
  formatDomainStatusLabel,
  formatEthiopianDateLocalized,
  formatEthiopianMonthName,
  formatIsoToEthiopian,
  formatLocalizedEthiopianDate,
  formatPaymentMethodLabel,
  getCurrentEthiopianDateInAddisAbaba,
  type MewachoPaymentMethod,
  type MewachoStatus,
} from '@mahbere/shared';
import { useLanguage } from '../../i18n/LanguageContext';
import { EthiopianDatePicker } from '../../components/EthiopianDatePicker';
import { MewachoSettingsCard } from '../../components/MewachoSettingsCard';
import {
  adminFinanceApi,
  ApiClientError,
  mewachoApi,
  type FinanceReportDto,
  type MewachoContributionDto,
  type MewachoReminderLogDto,
  type UnpaidMewachoReportDto,
} from '../../lib/api';

function formatEtb(value: number): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function statusPillClass(status: string): string {
  if (status === 'VERIFIED' || status === 'PAID') {
    return 'bg-olive-800/15 text-olive-800 border-olive-700/25';
  }
  if (status === 'PENDING_VERIFICATION' || status === 'PENDING') {
    return 'bg-amber-100 text-amber-800 border-amber-700/25';
  }
  if (status === 'REJECTED' || status === 'OVERDUE') {
    return 'bg-red-100 text-red-800 border-red-700/25';
  }
  return 'bg-parchment-200 text-ink-800 border-parchment-300';
}

export function AdminMewachoPage() {
  const { lang, t } = useLanguage();
  const defaultEthDate = getCurrentEthiopianDateInAddisAbaba();
  const [deacons, setDeacons] = useState<
    Array<{
      id: string;
      fullName: string;
      fullNameAm: string | null;
      title?: string | null;
      titleAm?: string | null;
      role?: string;
      email: string;
    }>
  >([]);
  const [contributions, setContributions] = useState<MewachoContributionDto[]>([]);
  const [report, setReport] = useState<FinanceReportDto | null>(null);
  const [unpaidReport, setUnpaidReport] =
    useState<UnpaidMewachoReportDto | null>(null);
  const [reminderLogs, setReminderLogs] = useState<MewachoReminderLogDto[]>([]);
  const [activeTab, setActiveTab] = useState<'ledger' | 'unpaid' | 'settings'>(
    'ledger',
  );
  const [sendingReminders, setSendingReminders] = useState(false);
  const [loading, setLoading] = useState(true);

  // Report & Ledger filters
  const [filterYear, setFilterYear] = useState<string>(String(defaultEthDate.year));
  const [filterMonth, setFilterMonth] = useState<string>('');
  const [filterMethod, setFilterMethod] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');

  // Record Direct Payment form
  const [showRecordForm, setShowRecordForm] = useState(false);
  const [userId, setUserId] = useState('');
  const [ethYear, setEthYear] = useState(defaultEthDate.year);
  const [ethMonth, setEthMonth] = useState(
    Math.min(12, Math.max(1, defaultEthDate.month)),
  );
  const [paidDateEth, setPaidDateEth] = useState(() => ({
    year: defaultEthDate.year,
    month: defaultEthDate.month,
    day: defaultEthDate.day,
    isoTimestamp: ethiopianPartsToIso(
      defaultEthDate.year,
      defaultEthDate.month,
      defaultEthDate.day,
    ).isoTimestamp,
  }));
  const [paymentMethod, setPaymentMethod] =
    useState<MewachoPaymentMethod>('CASH');
  const [amountEtb, setAmountEtb] = useState('250');
  const [transactionRef, setTransactionRef] = useState('');
  const [recordStatus, setRecordStatus] = useState<
    'VERIFIED' | 'PENDING_VERIFICATION' | 'REJECTED'
  >('VERIFIED');
  const [notes, setNotes] = useState('');

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Authenticated receipt preview
  const [receiptPreview, setReceiptPreview] = useState<{
    url: string;
    contentType: string;
    title: string;
  } | null>(null);

  const currentFilters = {
    ...(filterYear ? { ethiopianYear: Number(filterYear) } : {}),
    ...(filterMonth ? { ethiopianMonth: Number(filterMonth) } : {}),
    ...(filterMethod
      ? { paymentMethod: filterMethod as MewachoPaymentMethod }
      : {}),
    ...(filterStatus ? { status: filterStatus as MewachoStatus } : {}),
  };

  const targetUnpaidYear = filterYear
    ? Number(filterYear)
    : defaultEthDate.year;
  const targetUnpaidMonth = filterMonth
    ? Number(filterMonth)
    : Math.min(12, Math.max(1, defaultEthDate.month));

  const load = async () => {
    setLoading(true);
    try {
      const [dRes, cRes, rRes, uRes, logsRes] = await Promise.all([
        adminFinanceApi.listMembers(),
        adminFinanceApi.listContributions(currentFilters),
        adminFinanceApi.getReports({
          ...(filterYear ? { ethiopianYear: Number(filterYear) } : {}),
          ...(filterMonth ? { ethiopianMonth: Number(filterMonth) } : {}),
          ...(filterMethod
            ? { paymentMethod: filterMethod as MewachoPaymentMethod }
            : {}),
        }),
        adminFinanceApi.getUnpaid({
          ethiopianYear: targetUnpaidYear,
          ethiopianMonth: targetUnpaidMonth,
        }),
        adminFinanceApi.getReminderLogs(),
      ]);
      setDeacons(dRes.members);
      setContributions(cRes.contributions);
      setReport(rRes);
      setUnpaidReport(uRes);
      setReminderLogs(logsRes.logs);
      if (uRes.monthlyAmountEtb && amountEtb === '250') {
        setAmountEtb(String(uRes.monthlyAmountEtb));
      }
      if (!userId && dRes.members[0]) {
        setUserId(dRes.members[0].id);
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Unable to load financial report.', 'የፋይናንስ ሪፖርቱን መጫን አልተቻለም።'),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSendReminders = async (targetUserId?: string) => {
    setError(null);
    setMessage(null);
    setSendingReminders(true);
    try {
      const res = await adminFinanceApi.sendOverdueReminders({
        ethiopianYear: targetUnpaidYear,
        ethiopianMonth: targetUnpaidMonth,
        ...(targetUserId ? { targetUserId } : {}),
      });
      setMessage(
        t(
          `Sent ${res.createdInAppCount} in-app reminder(s); queued ${res.linkedTelegramTargets} Telegram alert(s) (${res.skippedUnlinkedCount} skipped/unlinked).`,
          `${res.createdInAppCount} የውስጥ ማሳሰቢያ እና ${res.linkedTelegramTargets} የቴሌግራም ማሳሰቢያ ተልኳል (${res.skippedUnlinkedCount} ቴሌግራም ያላገናኙ)።`,
        ),
      );
      await load();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Failed to send overdue reminders.', 'ማሳሰቢያ መላክ አልተሳካም።'),
      );
    } finally {
      setSendingReminders(false);
    }
  };

  useEffect(() => {
    void load();
  }, [filterYear, filterMonth, filterMethod, filterStatus]);

  const handleRecordSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await adminFinanceApi.recordContribution({
        userId,
        ethiopianYear: ethYear,
        ethiopianMonth: ethMonth,
        amountEtb: Number(amountEtb),
        paymentMethod,
        transactionRef: transactionRef.trim() || null,
        status: recordStatus,
        paidAt: paidDateEth.isoTimestamp,
        notes: notes.trim() || null,
      });
      setTransactionRef('');
      setNotes('');
      setShowRecordForm(false);
      setMessage(
        t(
          'Mewacho contribution recorded in the financial ledger.',
          'የመዋጮ ክፍያው በፋይናንስ መዝገብ ውስጥ ተመዝግቧል።',
        ),
      );
      await load();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Save failed.', 'ማስቀመጥ አልተሳካም።'),
      );
    }
  };

  const handleVerify = async (
    c: MewachoContributionDto,
    action: 'VERIFY' | 'REJECT',
  ) => {
    let rejectNotes: string | undefined;
    if (action === 'REJECT') {
      const memberName = c.deacon
        ? formatDeaconName(c.deacon.fullName, c.deacon.fullNameAm, {
            title: c.deacon.title,
            titleAm: c.deacon.titleAm,
            role: c.deacon.role,
            lang,
          })
        : t('member', 'አባል');
      const monthLabel = formatEthiopianMonthName(c.ethiopianMonth, lang);
      const reason = window.prompt(
        t(
          `Reason for rejecting ${memberName}'s ${monthLabel} payment (optional):`,
          `የ${memberName}ን የ${monthLabel} ክፍያ ውድቅ የማድረግ ምክንያት (አማራጭ)፦`,
        ),
      );
      if (reason === null) return;
      rejectNotes = reason.trim() || undefined;
    }

    setError(null);
    setMessage(null);
    try {
      await adminFinanceApi.verifyContribution(c.id, {
        action,
        notes: rejectNotes,
      });
      setMessage(
        action === 'VERIFY'
          ? t(
              'Contribution verified and added to collected totals.',
              'ክፍያው ተረጋግጧል፤ ወደ ጠቅላላ ገቢ ተጨምሯል።',
            )
          : t('Contribution marked as rejected.', 'ክፍያው ውድቅ መደረጉ ተመዝግቧል።'),
      );
      await load();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Verification failed.', 'ማረጋገጥ አልተሳካም።'),
      );
    }
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        t('Delete this Mewacho contribution record?', 'ይህን የመዋጮ ክፍያ መዝገብ ይሰርዙ?'),
      )
    )
      return;
    setError(null);
    setMessage(null);
    try {
      await adminFinanceApi.deleteContribution(id);
      setMessage(t('Mewacho record deleted.', 'የመዋጮ መዝገቡ ተሰርዟል።'));
      await load();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Delete failed.', 'መሰረዝ አልተቻለም።'),
      );
    }
  };

  const handleExportCsv = async () => {
    setError(null);
    try {
      await adminFinanceApi.downloadReportCsv(currentFilters);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('CSV export failed.', 'ሪፖርቱን ማውረድ አልተቻለም።'),
      );
    }
  };

  const openReceipt = async (c: MewachoContributionDto) => {
    try {
      const blobRes = await mewachoApi.fetchReceiptBlob(c.id, 'admin');
      const memberLabel = c.deacon
        ? formatDeaconName(c.deacon.fullName, c.deacon.fullNameAm, {
            title: c.deacon.title,
            titleAm: c.deacon.titleAm,
            role: c.deacon.role,
            lang,
          })
        : t('Member', 'አባል');
      setReceiptPreview({
        ...blobRes,
        title: `${memberLabel} — ${formatLocalizedEthiopianDate(
          {
            ethiopianYear: c.ethiopianYear,
            ethiopianMonth: c.ethiopianMonth,
          },
          lang,
        )}`,
      });
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Unable to open receipt.', 'ደረሰኙን መክፈት አልተቻለም።'),
      );
    }
  };

  const closeReceiptPreview = () => {
    if (receiptPreview) {
      URL.revokeObjectURL(receiptPreview.url);
    }
    setReceiptPreview(null);
  };

  const cashAndOtherTotal = report
    ? report.summary.cashTotalEtb +
      report.summary.mpesaTotalEtb +
      report.summary.otherBankTotalEtb
    : 0;

  return (
    <div className="space-y-6">
      {/* Print-only Formal Statement Header */}
      <div className="hidden print:block border-b-2 border-burgundy-900 pb-3 mb-4">
        <h1 className="font-serif text-2xl font-bold text-burgundy-900">
          {t(
            'Arba Minch De/Me/Medhanealem Cathedral Mahbere Estifanos — Mewacho Financial Statement',
            'አርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል ማኅበረ እስጢፋኖስ — የመዋጮ የሂሳብ ሪፖርት',
          )}
        </h1>
        <p className="text-xs text-ink-700 mt-1">
          {t('Filter Period:', 'የሪፖርት ጊዜ፦')}{' '}
          {filterYear
            ? t(`${filterYear} E.C.`, `${filterYear} ዓ.ም.`)
            : t('All Years', 'ሁሉም ዓመታት')}
          {filterMonth
            ? ` · ${formatEthiopianMonthName(Number(filterMonth), lang)}`
            : ` · ${t('All Months', 'ሁሉም ወራት')}`}
          {filterMethod ? ` · ${formatPaymentMethodLabel(filterMethod, lang)}` : ''} ·{' '}
          {t('Printed on:', 'የታተመበት ቀን፦')}{' '}
          {formatEthiopianDateLocalized(defaultEthDate, lang)}
        </p>
      </div>

      {/* Screen Header & Action Buttons */}
      <div className="rounded-2xl bg-gradient-to-r from-burgundy-900 to-burgundy-950 p-5 text-parchment-50 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sacredGold-400">
            <Coins className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-serif text-xl sm:text-3xl font-bold">
              {t('Mewacho & Financial Reports', 'መዋጮ እና የፋይናንስ ሪፖርት')}
            </h1>
            <p className="text-xs text-parchment-200/85 mt-0.5">
              {t(
                'Verify Telebirr, CBE, M-PESA, Bank & Cash contributions and export reports',
                'የቴሌብር፣ የኢትዮጵያ ንግድ ባንክ፣ ኤም-ፔሳ፣ ባንክ እና የጥሬ ገንዘብ መዋጮ ማረጋገጫ እና የፋይናንስ ሪፖርት',
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowRecordForm((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sacredGold-500 px-3.5 py-2 text-xs font-bold text-burgundy-950 hover:bg-sacredGold-400"
          >
            <Plus className="h-4 w-4" />
            {t('Record Direct Payment', 'ቀጥታ ክፍያ መዝግብ')}
          </button>
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-parchment-50 hover:bg-white/20"
          >
            <Download className="h-4 w-4" />
            {t('Export CSV', 'ፋይል አውርድ')}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-parchment-50 hover:bg-white/20"
          >
            <Printer className="h-4 w-4" />
            {t('Print Report', 'ሪፖርት አትም')}
          </button>
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-olive-700/40 bg-olive-800/10 px-4 py-2.5 text-xs font-semibold text-olive-900 print:hidden">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-800 print:hidden">
          {error}
        </div>
      )}

      {/* Navigation Filter Tabs */}
      <div className="flex flex-wrap gap-2 print:hidden">
        <button
          type="button"
          onClick={() => setActiveTab('ledger')}
          className={`min-h-[42px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
            activeTab === 'ledger'
              ? 'bg-burgundy-800 text-parchment-50 shadow-sm'
              : 'border border-parchment-300 bg-parchment-50 text-burgundy-900 hover:bg-parchment-100'
          }`}
        >
          <Coins className="h-4 w-4" />
          <span>{t('Reports & Ledger', 'ሪፖርት እና መዝገብ')}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('unpaid')}
          className={`min-h-[42px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
            activeTab === 'unpaid'
              ? 'bg-burgundy-800 text-parchment-50 shadow-sm'
              : 'border border-parchment-300 bg-parchment-50 text-burgundy-900 hover:bg-parchment-100'
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
          <span>{t('Unpaid This Month', 'ያልከፈሉ አባላት')}</span>
          {unpaidReport && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                activeTab === 'unpaid'
                  ? 'bg-sacredGold-500 text-burgundy-950'
                  : unpaidReport.unpaidCount > 0
                    ? 'bg-red-100 text-red-800'
                    : 'bg-olive-800/15 text-olive-800'
              }`}
            >
              {unpaidReport.unpaidCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`min-h-[42px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
            activeTab === 'settings'
              ? 'bg-burgundy-800 text-parchment-50 shadow-sm'
              : 'border border-parchment-300 bg-parchment-50 text-burgundy-900 hover:bg-parchment-100'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>{t('Mewacho Settings', 'የመዋጮ ቅንብር')}</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 shadow-sm grid gap-3 grid-cols-2 sm:grid-cols-4 print:hidden">
        <div>
          <label className="block text-[11px] font-semibold text-ink-700">
            {t('Ethiopian Year', 'ዓመተ ምሕረት')}
          </label>
          <select
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-xs sm:text-sm"
          >
            <option value="">{t('All Years', 'ሁሉም ዓመታት')}</option>
            {[defaultEthDate.year - 1, defaultEthDate.year, defaultEthDate.year + 1].map(
              (yr) => (
                <option key={yr} value={yr}>
                  {t(`${yr} E.C.`, `${yr} ዓ.ም.`)}
                </option>
              ),
            )}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-ink-700">
            {t('Ethiopian Month', 'ወር')}
          </label>
          <select
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-xs sm:text-sm"
          >
            <option value="">
              {t('All Months (Full Year)', 'ሁሉም ወራት (ሙሉ ዓመት)')}
            </option>
            {ETHIOPIAN_MONTHS.filter((m) => m.month <= 12).map((m) => (
              <option key={m.month} value={m.month}>
                {m.month}. {lang === 'am' ? m.amharic : m.english}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-ink-700">
            {t('Payment Method', 'የክፍያ መንገድ')}
          </label>
          <select
            value={filterMethod}
            onChange={(e) => setFilterMethod(e.target.value)}
            className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-xs sm:text-sm"
          >
            <option value="">{t('All Channels', 'ሁሉም መንገዶች')}</option>
            {MEWACHO_PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {formatPaymentMethodLabel(m, lang)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-ink-700">
            {t('Verification Status', 'የማረጋገጫ ሁኔታ')}
          </label>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-xs sm:text-sm"
          >
            <option value="">{t('All Statuses', 'ሁሉም ሁኔታዎች')}</option>
            <option value="PENDING_VERIFICATION">
              {formatDomainStatusLabel('PENDING_VERIFICATION', lang)}
            </option>
            <option value="VERIFIED">
              {formatDomainStatusLabel('VERIFIED', lang)}
            </option>
            <option value="REJECTED">
              {formatDomainStatusLabel('REJECTED', lang)}
            </option>
            <option value="PAID">{t('Legacy Paid', 'የቀድሞ የተከፈለ')}</option>
          </select>
        </div>
      </div>

      {/* Record Direct Desk/Cash/Bank Payment Form */}
      {showRecordForm && (
        <form
          onSubmit={handleRecordSave}
          className="rounded-2xl border border-sacredGold-500/60 bg-parchment-50 p-5 sm:p-6 shadow-sm space-y-4 print:hidden"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-burgundy-900">
              {t('Record Direct Member Contribution', 'የአባል ቀጥታ ክፍያ መዝግብ')}
            </h2>
            <button
              type="button"
              onClick={() => setShowRecordForm(false)}
              className="text-xs font-semibold text-ink-700 hover:underline"
            >
              {t('Close', 'ዝጋ')}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold">
                {t('Approved Member', 'የጸደቀ አባል')}
              </label>
              <select
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">
                  {t('-- Select Member --', '-- አባል ይምረጡ --')}
                </option>
                {deacons.map((d) => (
                  <option key={d.id} value={d.id}>
                    {formatDeaconName(d.fullName, d.fullNameAm, {
                      title: d.title,
                      titleAm: d.titleAm,
                      role: d.role,
                      lang,
                    })}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <EthiopianDatePicker
                label={t('Contribution Month & Year', 'የመዋጮ ወር እና ዓ.ም.')}
                year={ethYear}
                month={ethMonth}
                showDay={false}
                allowPagume={false}
                showGregorianHint={false}
                onChange={(next) => {
                  setEthYear(next.year);
                  setEthMonth(next.month);
                }}
              />
            </div>
          </div>

          <div>
            <EthiopianDatePicker
              label={t('Payment Date (Ethiopian Calendar)', 'የክፍያ ቀን (በኢትዮጵያ ዘመን አቆጣጠር)')}
              year={paidDateEth.year}
              month={paidDateEth.month}
              day={paidDateEth.day}
              showTodayButton
              onChange={(next) =>
                setPaidDateEth({
                  year: next.year,
                  month: next.month,
                  day: next.day,
                  isoTimestamp: next.isoTimestamp,
                })
              }
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold">
                {t('Payment Method', 'የክፍያ መንገድ')}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as MewachoPaymentMethod)
                }
                className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
              >
                {MEWACHO_PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {formatPaymentMethodLabel(m, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold">
                {t('Amount (ETB)', 'መጠን (በብር)')}
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                value={amountEtb}
                onChange={(e) => setAmountEtb(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold">
                {t('Transaction Ref', 'የግብይት ማጣቀሻ')}{' '}
                {MEWACHO_PAYMENT_METHOD_META[paymentMethod].requiresTransactionRef
                  ? '*'
                  : t('(Optional)', '(አማራጭ)')}
              </label>
              <input
                type="text"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                required={
                  MEWACHO_PAYMENT_METHOD_META[paymentMethod]
                    .requiresTransactionRef
                }
                placeholder={
                  lang === 'am'
                    ? t('Transaction reference number', 'የግብይት ማጣቀሻ ቁጥር')
                    : MEWACHO_PAYMENT_METHOD_META[paymentMethod].refPlaceholder
                }
                className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold">
                {t('Initial Status', 'የመጀመሪያ ሁኔታ')}
              </label>
              <select
                value={recordStatus}
                onChange={(e) =>
                  setRecordStatus(
                    e.target.value as
                      | 'VERIFIED'
                      | 'PENDING_VERIFICATION'
                      | 'REJECTED',
                  )
                }
                className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
              >
                <option value="VERIFIED">
                  {formatDomainStatusLabel('VERIFIED', lang)}
                </option>
                <option value="PENDING_VERIFICATION">
                  {formatDomainStatusLabel('PENDING_VERIFICATION', lang)}
                </option>
                <option value="REJECTED">
                  {formatDomainStatusLabel('REJECTED', lang)}
                </option>
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <div className="flex-1">
              <label className="block text-xs font-semibold">
                {t('Notes', 'ማስታወሻ')}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-burgundy-800 px-5 py-2 text-sm font-semibold text-parchment-50 hover:bg-burgundy-900"
            >
              {t('Save Contribution', 'ክፍያውን አስቀምጥ')}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'settings' && (
        <MewachoSettingsCard onSaved={() => void load()} />
      )}

      {activeTab === 'unpaid' && unpaidReport && (
        <div className="space-y-6 print:hidden">
          <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-burgundy-900">
                  {t('Unpaid Members', 'ያልከፈሉ አባላት')} —{' '}
                  {formatLocalizedEthiopianDate(
                    {
                      ethiopianYear: unpaidReport.ethiopianYear,
                      ethiopianMonth: unpaidReport.ethiopianMonth,
                    },
                    lang,
                  )}
                </h2>
                <p className="text-xs text-ink-700 mt-1">
                  {t(
                    `Due Ethiopian Day: ${unpaidReport.dueEthiopianDay} · Expected: ${unpaidReport.monthlyAmountEtb} ETB · ${unpaidReport.unpaidCount} of ${unpaidReport.totalApprovedMembers} member(s) unpaid`,
                    `የመክፈያ ቀን፦ ${unpaidReport.dueEthiopianDay} · ወርኃዊ መጠን፦ ${unpaidReport.monthlyAmountEtb} ብር · ከ${unpaidReport.totalApprovedMembers} አባላት ${unpaidReport.unpaidCount} ያልከፈሉ`,
                  )}
                  {unpaidReport.daysOverdue > 0 && (
                    <span className="ml-2 inline-flex rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-800">
                      {t(
                        `${unpaidReport.daysOverdue} day(s) overdue`,
                        `${unpaidReport.daysOverdue} ቀናት አልፏል`,
                      )}
                    </span>
                  )}
                </p>
              </div>

              <button
                type="button"
                disabled={sendingReminders || unpaidReport.unpaidMembers.length === 0}
                onClick={() => void handleSendReminders()}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-burgundy-800 px-4 py-2.5 text-xs sm:text-sm font-bold text-parchment-50 hover:bg-burgundy-900 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {sendingReminders
                  ? t('Sending Reminders...', 'ማሳሰቢያ በመላክ ላይ...')
                  : t('Send Overdue Reminders', 'ማሳሰቢያ ላክ')}
              </button>
            </div>

            {unpaidReport.unpaidMembers.length === 0 ? (
              <div className="rounded-xl border border-olive-700/30 bg-olive-800/10 p-4 text-sm font-semibold text-olive-900">
                {t(
                  'All approved members have submitted or verified contributions for this month.',
                  'ሁሉም የጸደቁ አባላት ለዚህ ወር መዋጮአቸውን አስገብተዋል።',
                )}
              </div>
            ) : (
              <>
                <div className="sm:hidden space-y-3">
                  {unpaidReport.unpaidMembers.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-parchment-300 bg-white p-4 text-xs space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-burgundy-900">
                            {formatDeaconName(m.fullName, m.fullNameAm, {
                              title: m.title,
                              titleAm: m.titleAm,
                              role: m.role,
                              lang,
                            })}
                          </p>
                          <p className="text-ink-700 break-all mt-0.5">
                            {m.phone || m.email}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            m.telegramLinked
                              ? 'bg-olive-800/15 text-olive-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {m.telegramLinked
                            ? t('Telegram Linked', 'ቴሌግራም ተገናኝቷል')
                            : t('No Telegram', 'ቴሌግራም የለም')}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-ink-700">
                        <span>
                          {t('Status:', 'ሁኔታ፦')}{' '}
                          <strong>{formatDomainStatusLabel(m.contributionStatus, lang)}</strong>
                          {m.daysOverdue > 0
                            ? ` · ${t(
                                `${m.daysOverdue} day(s) overdue`,
                                `${m.daysOverdue} ቀናት አልፏል`,
                              )}`
                            : ''}
                        </span>
                        <button
                          type="button"
                          disabled={sendingReminders}
                          onClick={() => void handleSendReminders(m.id)}
                          className="min-h-[38px] inline-flex items-center gap-1 rounded-lg bg-burgundy-800 px-3 py-1.5 font-semibold text-white"
                        >
                          <BellRing className="h-3.5 w-3.5" />
                          {t('Remind', 'አሳስብ')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-parchment-300 text-xs uppercase text-ink-700">
                        <th className="py-2">{t('Member', 'አባል')}</th>
                        <th className="py-2">{t('Contact & Telegram', 'መገናኛ እና ቴሌግራም')}</th>
                        <th className="py-2">{t('Status / Overdue', 'ሁኔታ / የዘገየበት ጊዜ')}</th>
                        <th className="py-2">{t('Last Reminded', 'የመጨረሻ ማሳሰቢያ')}</th>
                        <th className="py-2">{t('Action', 'እርምጃ')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {unpaidReport.unpaidMembers.map((m) => (
                        <tr
                          key={m.id}
                          className="border-b border-parchment-200 last:border-0"
                        >
                          <td className="py-3">
                            <p className="font-semibold text-burgundy-900">
                              {formatDeaconName(m.fullName, m.fullNameAm, {
                                title: m.title,
                                titleAm: m.titleAm,
                                role: m.role,
                                lang,
                              })}
                            </p>
                          </td>
                          <td className="py-3 text-xs">
                            <p className="text-ink-800">{m.phone || m.email}</p>
                            <span
                              className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                m.telegramLinked
                                  ? 'bg-olive-800/15 text-olive-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {m.telegramLinked
                                ? t('Telegram Linked', 'ቴሌግራም ተገናኝቷል')
                                : t('Telegram Unlinked', 'ቴሌግራም አልተገናኘም')}
                            </span>
                          </td>
                          <td className="py-3 text-xs">
                            <span className="font-semibold text-red-700">
                              {formatDomainStatusLabel(m.contributionStatus, lang)}
                            </span>
                            {m.daysOverdue > 0 && (
                              <p className="text-ink-700">
                                {t(
                                  `${m.daysOverdue} day(s) overdue`,
                                  `${m.daysOverdue} ቀናት አልፏል`,
                                )}
                              </p>
                            )}
                          </td>
                          <td className="py-3 text-xs text-ink-700">
                            {m.lastRemindedAt
                              ? m.lastRemindedAt.slice(0, 16).replace('T', ' ')
                              : t('Never', 'አልተላከም')}
                          </td>
                          <td className="py-3">
                            <button
                              type="button"
                              disabled={sendingReminders}
                              onClick={() => void handleSendReminders(m.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-burgundy-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-burgundy-900 disabled:opacity-50"
                            >
                              <BellRing className="h-3.5 w-3.5" />
                              {t('Remind', 'አሳስብ')}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 sm:p-6 shadow-sm space-y-3">
            <h3 className="font-serif text-lg sm:text-xl font-bold text-burgundy-900">
              {t(
                `Mewacho Reminder Delivery Logs (${reminderLogs.length})`,
                `የመዋጮ ማሳሰቢያ መድረሻ መዝገብ (${reminderLogs.length})`,
              )}
            </h3>
            {reminderLogs.length === 0 ? (
              <p className="text-xs text-ink-700">
                {t(
                  'No Mewacho reminder deliveries logged yet.',
                  'እስካሁን የተላከ የመዋጮ ማሳሰቢያ መዝገብ የለም።',
                )}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-parchment-300 text-ink-700 uppercase">
                      <th className="py-2 pr-3">{t('Recipient', 'ተቀባይ')}</th>
                      <th className="py-2 pr-3">{t('Status', 'ሁኔታ')}</th>
                      <th className="py-2 pr-3">{t('Details', 'ዝርዝር')}</th>
                      <th className="py-2">{t('Timestamp', 'ሰዓት')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reminderLogs.map((l) => (
                      <tr
                        key={l.id}
                        className="border-b border-parchment-200 last:border-0"
                      >
                        <td className="py-2 pr-3 font-semibold text-burgundy-900">
                          {formatDeaconName(l.user.fullName, l.user.fullNameAm, {
                            title: l.user.title,
                            titleAm: l.user.titleAm,
                            role: l.user.role,
                            lang,
                          })}
                        </td>
                        <td className="py-2 pr-3 font-bold">
                          <span
                            className={
                              l.status === 'SENT'
                                ? 'text-olive-800'
                                : l.status === 'FAILED'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                            }
                          >
                            {formatDomainStatusLabel(l.status, lang)}
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-ink-700">
                          {l.errorReason || l.messagePreview || '—'}
                        </td>
                        <td className="py-2 whitespace-nowrap text-ink-700">
                          {formatIsoToEthiopian(l.createdAt, lang)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Financial Summary Cards */}
      {activeTab === 'ledger' && report && (
        <>
          <div className="grid gap-4 grid-cols-2 lg:grid-cols-5">
            <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 shadow-sm col-span-2 lg:col-span-1">
              <p className="text-[11px] font-semibold uppercase text-ink-700">
                {t('Total Collected (Verified)', 'ጠቅላላ የተሰበሰበ (የተረጋገጠ)')}
              </p>
              <p className="mt-1 font-serif text-2xl font-bold text-olive-800">
                {formatEtb(report.summary.totalVerifiedEtb)} {t('ETB', 'ብር')}
              </p>
              <p className="text-[11px] text-ink-700 mt-0.5">
                {t(
                  `${report.summary.verifiedCount} verified payments`,
                  `${report.summary.verifiedCount} የተረጋገጡ ክፍያዎች`,
                )}
              </p>
            </div>

            <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-ink-700">
                {t('Telebirr Total', 'የቴሌብር ጠቅላላ')}
              </p>
              <p className="mt-1 font-serif text-xl sm:text-2xl font-bold text-burgundy-900">
                {formatEtb(report.summary.telebirrTotalEtb)} {t('ETB', 'ብር')}
              </p>
            </div>

            <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-ink-700">
                {t('CBE Total (Birr + Bank)', 'የኢትዮጵያ ንግድ ባንክ ጠቅላላ')}
              </p>
              <p className="mt-1 font-serif text-xl sm:text-2xl font-bold text-burgundy-900">
                {formatEtb(report.summary.cbeTotalEtb)} {t('ETB', 'ብር')}
              </p>
            </div>

            <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-ink-700">
                {t('Cash & Other Banks', 'ጥሬ ገንዘብ እና ሌሎች ባንኮች')}
              </p>
              <p className="mt-1 font-serif text-xl sm:text-2xl font-bold text-burgundy-900">
                {formatEtb(cashAndOtherTotal)} {t('ETB', 'ብር')}
              </p>
            </div>

            <div className="rounded-2xl border border-amber-700/30 bg-amber-50/70 p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase text-amber-900">
                {t('Pending Verifications', 'ማረጋገጫ የሚጠብቁ')}
              </p>
              <p className="mt-1 font-serif text-xl sm:text-2xl font-bold text-amber-800">
                {report.summary.pendingCount}
              </p>
              <p className="text-[11px] text-amber-900 mt-0.5">
                {t(
                  `${formatEtb(report.summary.totalPendingEtb)} ETB awaiting review`,
                  `${formatEtb(report.summary.totalPendingEtb)} ብር ማረጋገጫ የሚጠብቁ`,
                )}
              </p>
            </div>
          </div>

          {/* Payment Channel Breakdown & Member Compliance */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8 rounded-2xl border border-parchment-300 bg-parchment-50 p-4 sm:p-6 shadow-sm space-y-4">
              <h2 className="font-serif text-xl font-bold text-burgundy-900">
                {t('Breakdown by Payment Channel', 'በክፍያ መንገድ ዝርዝር')}
              </h2>
              <div className="space-y-3">
                {report.channelBreakdown.map((ch) => (
                  <div key={ch.paymentMethod} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-burgundy-900">
                        {formatPaymentMethodLabel(ch.paymentMethod, lang)}
                      </span>
                      <span className="font-semibold text-ink-900 shrink-0">
                        {ch.verifiedCount} {t('tx', 'ግብይቶች')} ·{' '}
                        {formatEtb(ch.verifiedEtb)} {t('ETB', 'ብር')} ({ch.sharePercent}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-parchment-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-burgundy-800 to-sacredGold-500 transition-all"
                        style={{ width: `${Math.min(100, ch.sharePercent)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 rounded-2xl border border-parchment-300 bg-parchment-50 p-4 sm:p-6 shadow-sm space-y-3">
              <h2 className="font-serif text-xl font-bold text-burgundy-900">
                {t('Member Compliance Summary', 'የአባላት ክፍያ ተሳትፎ ማጠቃለያ')}
              </h2>
              <p className="text-xs text-ink-700">
                {t(
                  'Approved active Mahbere members who contributed in the filtered period:',
                  'በተመረጠው ጊዜ ውስጥ መዋጮ የከፈሉ የጸደቁ የማኅበር አባላት፦',
                )}
              </p>
              <div className="grid grid-cols-2 gap-2.5 text-center pt-1">
                <div className="rounded-xl border border-parchment-300 bg-white p-3">
                  <p className="text-[11px] text-ink-700 uppercase font-semibold">
                    {t('Paid Members', 'የከፈሉ አባላት')}
                  </p>
                  <p className="font-serif text-2xl font-bold text-olive-800">
                    {report.memberCompliance.paidMembersCount}
                  </p>
                </div>
                <div className="rounded-xl border border-parchment-300 bg-white p-3">
                  <p className="text-[11px] text-ink-700 uppercase font-semibold">
                    {t('Unpaid Members', 'ያልከፈሉ አባላት')}
                  </p>
                  <p className="font-serif text-2xl font-bold text-red-700">
                    {report.memberCompliance.unpaidMembersCount}
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-parchment-300 bg-white p-3 flex items-center justify-between text-xs">
                <span className="font-semibold text-ink-800">
                  {t('Compliance Rate', 'የክፍያ ምጣኔ')} (
                  {report.memberCompliance.paidMembersCount}/
                  {report.memberCompliance.totalApprovedMembers})
                </span>
                <span className="font-bold text-burgundy-900">
                  {report.memberCompliance.compliancePercent}%
                </span>
              </div>
            </div>
          </div>

          {/* Monthly Collection Trend */}
          <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 sm:p-6 shadow-sm space-y-3">
            <h2 className="font-serif text-xl font-bold text-burgundy-900">
              {t(
                'Monthly Collection Trend (Meskerem – Nehase)',
                'ወርሃዊ የገቢ አዝማሚያ (መስከረም – ነሐሴ)',
              )}
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-parchment-300 text-ink-700 uppercase">
                    <th className="py-2 pr-3">{t('Month', 'ወር')}</th>
                    <th className="py-2 pr-3">{t('Verified (ETB)', 'የተረጋገጠ (ብር)')}</th>
                    <th className="py-2 pr-3">{t('Pending (ETB)', 'በመጠባበቅ (ብር)')}</th>
                    <th className="py-2 pr-3">{t('Paid Members', 'የከፈሉ አባላት')}</th>
                    <th className="py-2">{t('Unpaid Members', 'ያልከፈሉ አባላት')}</th>
                  </tr>
                </thead>
                <tbody>
                  {report.monthlyTrend.map((m) => (
                    <tr
                      key={m.ethiopianMonth}
                      className="border-b border-parchment-200 last:border-0"
                    >
                      <td className="py-2 pr-3 font-semibold text-burgundy-900 whitespace-nowrap">
                        {m.ethiopianMonth}.{' '}
                        {lang === 'am' ? m.monthNameAm : m.monthNameEn}
                      </td>
                      <td className="py-2 pr-3 font-bold text-olive-800">
                        {formatEtb(m.verifiedEtb)} {t('ETB', 'ብር')} ({m.verifiedCount})
                      </td>
                      <td className="py-2 pr-3 text-amber-800">
                        {formatEtb(m.pendingEtb)} {t('ETB', 'ብር')} ({m.pendingCount})
                      </td>
                      <td className="py-2 pr-3 font-semibold">
                        {m.paidMembersCount}
                      </td>
                      <td className="py-2 text-ink-700">{m.unpaidMembersCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Verification Queue & Contribution Ledger */}
      {activeTab === 'ledger' && (
      <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-4 sm:p-6 shadow-sm space-y-4">
        <h2 className="font-serif text-xl font-bold text-burgundy-900">
          {t(
            'Verification Queue & Contribution Ledger',
            'የማረጋገጫ ዝርዝር እና የመዋጮ መዝገብ',
          )}{' '}
          ({contributions.length})
        </h2>

        {loading ? (
          <p className="text-sm text-ink-700">
            {t('Loading ledger...', 'መዝገቡን በመጫን ላይ...')}
          </p>
        ) : contributions.length === 0 ? (
          <p className="text-sm text-ink-700">
            {t(
              'No Mewacho contributions match the current filter.',
              'ከተመረጠው ማጣሪያ ጋር የሚዛመድ የመዋጮ ክፍያ የለም።',
            )}
          </p>
        ) : (
          <>
            {/* Mobile Stacked Cards */}
            <div className="sm:hidden space-y-3">
              {contributions.map((c) => {
                const isPending =
                  c.status === 'PENDING_VERIFICATION' || c.status === 'PENDING';
                return (
                  <div
                    key={c.id}
                    className="rounded-xl border border-parchment-300 bg-white p-4 text-xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm text-burgundy-900">
                          {c.deacon
                            ? formatDeaconName(
                                c.deacon.fullName,
                                c.deacon.fullNameAm,
                                {
                                  title: c.deacon.title,
                                  titleAm: c.deacon.titleAm,
                                  role: c.deacon.role,
                                  lang,
                                },
                              )
                            : c.deaconId}
                        </p>
                        <p className="text-ink-700">
                          {formatLocalizedEthiopianDate(
                            {
                              ethiopianYear: c.ethiopianYear,
                              ethiopianMonth: c.ethiopianMonth,
                            },
                            lang,
                          )}
                          {c.paidAt && (
                            <span> · {formatIsoToEthiopian(c.paidAt, lang)}</span>
                          )}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusPillClass(
                          c.status,
                        )}`}
                      >
                        {formatDomainStatusLabel(c.status, lang)}
                      </span>
                    </div>

                    <p className="font-semibold">
                      {formatEtb(c.amountEtb ?? c.amount)} {t('ETB', 'ብር')} ·{' '}
                      {formatPaymentMethodLabel(c.paymentMethod, lang)}
                      {c.transactionRef ? ` · ${c.transactionRef}` : ''}
                    </p>
                    {c.notes && <p className="text-ink-700">{c.notes}</p>}

                    <div className="flex flex-wrap gap-2 pt-1 print:hidden">
                      {c.hasReceipt && (
                        <button
                          type="button"
                          onClick={() => void openReceipt(c)}
                          className="min-h-[44px] inline-flex items-center gap-1 rounded-xl border border-parchment-300 bg-parchment-50 px-3 py-2 font-semibold text-burgundy-900"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {t('Receipt', 'ደረሰኝ')}
                        </button>
                      )}
                      {isPending && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleVerify(c, 'VERIFY')}
                            className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-olive-800 px-3 py-2 font-semibold text-white"
                          >
                            <Check className="h-3.5 w-3.5" />
                            {t('Verify', 'አረጋግጥ')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleVerify(c, 'REJECT')}
                            className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-amber-600 px-3 py-2 font-semibold text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                            {t('Reject', 'ውድቅ አድርግ')}
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDelete(c.id)}
                        className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-red-700 px-3 py-2 font-semibold text-white"
                        aria-label={t('Delete', 'ሰርዝ')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-parchment-300 text-xs uppercase text-ink-700">
                    <th className="py-2">{t('Member', 'አባል')}</th>
                    <th className="py-2">{t('Month / Year', 'ወር / ዓ.ም.')}</th>
                    <th className="py-2">{t('Channel & Ref', 'መንገድ እና ማጣቀሻ')}</th>
                    <th className="py-2">{t('Amount', 'መጠን')}</th>
                    <th className="py-2">{t('Status', 'ሁኔታ')}</th>
                    <th className="py-2 print:hidden">{t('Actions', 'እርምጃዎች')}</th>
                  </tr>
                </thead>
                <tbody>
                  {contributions.map((c) => {
                    const isPending =
                      c.status === 'PENDING_VERIFICATION' ||
                      c.status === 'PENDING';
                    return (
                      <tr
                        key={c.id}
                        className="border-b border-parchment-200 last:border-0"
                      >
                        <td className="py-3">
                          <p className="font-semibold text-burgundy-900">
                            {c.deacon
                              ? formatDeaconName(
                                  c.deacon.fullName,
                                  c.deacon.fullNameAm,
                                  {
                                    title: c.deacon.title,
                                    titleAm: c.deacon.titleAm,
                                    role: c.deacon.role,
                                    lang,
                                  },
                                )
                              : c.deaconId}
                          </p>
                        </td>
                        <td className="py-3">
                          <p className="font-medium">
                            {formatLocalizedEthiopianDate(
                              {
                                ethiopianYear: c.ethiopianYear,
                                ethiopianMonth: c.ethiopianMonth,
                              },
                              lang,
                            )}
                          </p>
                          {(c.paidAt || c.verifiedAt) && (
                            <p className="text-[11px] text-ink-700">
                              {t('Paid:', 'የተከፈለበት፦')}{' '}
                              {formatIsoToEthiopian(c.paidAt ?? c.verifiedAt, lang)}
                            </p>
                          )}
                        </td>
                        <td className="py-3 text-xs">
                          <p className="font-semibold">
                            {formatPaymentMethodLabel(c.paymentMethod, lang)}
                          </p>
                          <p className="font-mono text-ink-700">
                            {c.transactionRef ?? c.receiptNumber ?? '—'}
                          </p>
                        </td>
                        <td className="py-3 font-semibold whitespace-nowrap">
                          {formatEtb(c.amountEtb ?? c.amount)} {t('ETB', 'ብር')}
                        </td>
                        <td className="py-3">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold ${statusPillClass(
                              c.status,
                            )}`}
                          >
                            {formatDomainStatusLabel(c.status, lang)}
                          </span>
                        </td>
                        <td className="py-3 print:hidden">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {c.hasReceipt && (
                              <button
                                type="button"
                                onClick={() => void openReceipt(c)}
                                className="inline-flex items-center gap-1 rounded-lg border border-parchment-300 bg-white px-2.5 py-1 text-xs font-semibold text-burgundy-900 hover:bg-parchment-100"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                {t('Receipt', 'ደረሰኝ')}
                              </button>
                            )}
                            {isPending && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleVerify(c, 'VERIFY')}
                                  className="rounded-lg bg-olive-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-olive-900"
                                >
                                  {t('Verify', 'አረጋግጥ')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleVerify(c, 'REJECT')}
                                  className="rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                                >
                                  {t('Reject', 'ውድቅ አድርግ')}
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleDelete(c.id)}
                              className="rounded-lg bg-red-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-800"
                            >
                              {t('Delete', 'ሰርዝ')}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      )}

      {/* Receipt Preview Modal */}
      {receiptPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 print:hidden">
          <div className="w-full max-w-2xl rounded-2xl bg-parchment-50 border border-parchment-300 p-4 sm:p-6 shadow-2xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-serif text-lg font-bold text-burgundy-900 truncate">
                {receiptPreview.title}
              </p>
              <button
                type="button"
                onClick={closeReceiptPreview}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg hover:bg-parchment-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {receiptPreview.contentType.includes('pdf') ? (
              <iframe
                src={receiptPreview.url}
                title={t('Receipt PDF', 'የደረሰኝ ፒዲኤፍ')}
                className="w-full h-[65vh] rounded-xl border border-parchment-300 bg-white"
              />
            ) : (
              <img
                src={receiptPreview.url}
                alt={t('Payment receipt', 'የክፍያ ደረሰኝ')}
                className="max-h-[70vh] w-full object-contain rounded-xl border border-parchment-300 bg-white"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

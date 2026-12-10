import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  Plus,
  Receipt,
  Upload,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  MEWACHO_PAYMENT_METHOD_META,
  MEWACHO_PAYMENT_METHODS,
  ethiopianPartsToIso,
  formatDomainStatusLabel,
  formatIsoToEthiopian,
  formatLocalizedEthiopianDate,
  formatPaymentMethodLabel,
  getCurrentEthiopianDateInAddisAbaba,
  type MewachoPaymentMethod,
} from '@mahbere/shared';
import { useLanguage } from '../../i18n/LanguageContext';
import { EthiopianDatePicker } from '../../components/EthiopianDatePicker';
import {
  ApiClientError,
  mewachoApi,
  type MewachoContributionDto,
  type MewachoMonthlyChecklistItem,
  type MewachoSummaryDto,
} from '../../lib/api';

export function MyMewachoPage() {
  const { lang, t } = useLanguage();
  const defaultEthDate = getCurrentEthiopianDateInAddisAbaba();
  const [selectedYear, setSelectedYear] = useState(defaultEthDate.year);
  const [contributions, setContributions] = useState<MewachoContributionDto[]>([]);
  const [checklist, setChecklist] = useState<MewachoMonthlyChecklistItem[]>([]);
  const [summary, setSummary] = useState<MewachoSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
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
    useState<MewachoPaymentMethod>('TELEBIRR');
  const [amountEtb, setAmountEtb] = useState('250');
  const [transactionRef, setTransactionRef] = useState('');
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [receiptPreview, setReceiptPreview] = useState<{
    url: string;
    contentType: string;
    title: string;
  } | null>(null);

  const formatCurrency = (currency: string) =>
    lang === 'am' && currency === 'ETB' ? 'ብር' : currency;

  const statusBadge = (status: string) => {
    const label = formatDomainStatusLabel(status, lang);
    if (status === 'VERIFIED' || status === 'PAID') {
      return {
        label,
        cls: 'bg-olive-800/15 text-olive-800 border-olive-700/25',
      };
    }
    if (status === 'PENDING_VERIFICATION' || status === 'PENDING') {
      return {
        label,
        cls: 'bg-amber-100 text-amber-800 border-amber-700/25',
      };
    }
    if (status === 'REJECTED' || status === 'OVERDUE') {
      return {
        label,
        cls: 'bg-red-100 text-red-800 border-red-700/25',
      };
    }
    if (status === 'EXEMPT') {
      return {
        label,
        cls: 'bg-parchment-200 text-ink-800 border-parchment-300',
      };
    }
    return {
      label,
      cls: 'bg-white text-ink-700 border-parchment-300',
    };
  };

  const loadData = async (year = selectedYear) => {
    setLoading(true);
    try {
      const res = await mewachoApi.getDeaconMewacho(year);
      setContributions(res.contributions);
      setChecklist(res.monthlyChecklist);
      setSummary(res.summary);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Unable to load Mewacho records.', 'የመዋጮ መረጃዎችን መጫን አልተቻለም።'),
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData(selectedYear);
  }, [selectedYear]);

  const openSubmitModal = (year?: number, month?: number) => {
    setError(null);
    setMessage(null);
    setEthYear(year ?? selectedYear);
    setEthMonth(month ?? Math.min(12, Math.max(1, defaultEthDate.month)));
    const nowEc = getCurrentEthiopianDateInAddisAbaba();
    setPaidDateEth({
      year: nowEc.year,
      month: nowEc.month,
      day: nowEc.day,
      isoTimestamp: ethiopianPartsToIso(nowEc.year, nowEc.month, nowEc.day)
        .isoTimestamp,
    });
    setPaymentMethod('TELEBIRR');
    setAmountEtb('250');
    setTransactionRef('');
    setNotes('');
    setReceiptFile(null);
    setModalOpen(true);
  };

  const submitMewacho = async () => {
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      await mewachoApi.submitPaymentWithReceipt(
        {
          ethiopianYear: Number(ethYear),
          ethiopianMonth: Number(ethMonth),
          amountEtb: Number(amountEtb),
          paymentMethod,
          paidAt: paidDateEth.isoTimestamp,
          ...(transactionRef.trim() ? { transactionRef: transactionRef.trim() } : {}),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        },
        receiptFile,
      );
      setModalOpen(false);
      setMessage(
        t(
          'Mewacho payment submitted and queued for treasurer verification.',
          'የመዋጮ ክፍያዎ ተልኳል፤ የሂሳብ ሹም ማረጋገጫ በመጠባበቅ ላይ ነው።',
        ),
      );
      await loadData(selectedYear);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Failed to submit Mewacho payment.', 'ክፍያውን ማስገባት አልተሳካም።'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitMewacho();
  };

  const openReceipt = async (c: MewachoContributionDto) => {
    try {
      const blobRes = await mewachoApi.fetchReceiptBlob(c.id, 'deacon');
      setReceiptPreview({
        ...blobRes,
        title: `${lang === 'am' ? c.ethiopianMonthNameAm : c.ethiopianMonthNameEn} ${c.ethiopianYear}`,
      });
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : t('Unable to load receipt.', 'ደረሰኙን መክፈት አልተቻለም።'),
      );
    }
  };

  const closeReceiptPreview = () => {
    if (receiptPreview) URL.revokeObjectURL(receiptPreview.url);
    setReceiptPreview(null);
  };

  const methodMeta = MEWACHO_PAYMENT_METHOD_META[paymentMethod];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Modern Header */}
      <div className="rounded-2xl bg-gradient-to-r from-burgundy-900 to-burgundy-950 p-5 text-parchment-50 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sacredGold-400">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-serif text-xl sm:text-3xl font-bold">
              {t('My Mewacho Contributions', 'የእኔ የመዋጮ መዝገብ')}
            </h1>
            <p className="text-xs text-parchment-200/85 mt-0.5">
              {t(
                'Private monthly contribution ledger & payment submission',
                'ወርሃዊ መዋጮ መከታተያ እና በቴሌብር / ባንክ መክፈያ',
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openSubmitModal()}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sacredGold-500 px-4 py-2.5 text-sm font-bold text-burgundy-950 shadow-sm hover:bg-sacredGold-400 shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{t('Submit Mewacho Payment', 'መዋጮ ክፍያ አስገባ')}</span>
        </button>
      </div>

      {message && (
        <div className="rounded-xl border border-olive-700/40 bg-olive-800/10 px-4 py-2.5 text-xs font-semibold text-olive-900">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-800 flex items-center justify-between gap-2">
          <span>{error}</span>
          {modalOpen && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitMewacho()}
              className="shrink-0 rounded-lg border border-red-300 bg-white px-3 py-1 font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50"
            >
              {t('Retry', 'እንደገና ሞክር')}
            </button>
          )}
        </div>
      )}

      {summary && (
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-parchment-300 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase text-ink-700">
              {t('Total Verified Paid', 'ጠቅላላ የተረጋገጠ')}
            </p>
            <p className="mt-1 font-serif text-xl sm:text-2xl font-bold text-olive-800">
              {summary.totalPaidAmount.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{' '}
              {formatCurrency(summary.currency)}
            </p>
          </div>
          <div className="rounded-2xl border border-parchment-300 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase text-ink-700">
              {t('Verified Months', 'የተረጋገጡ ወራት')}
            </p>
            <p className="mt-1 font-serif text-xl sm:text-2xl font-bold text-burgundy-900">
              {summary.paidCount}
            </p>
          </div>
          <div className="rounded-2xl border border-parchment-300 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase text-ink-700">
              {t('Pending Review', 'ማረጋገጫ በመጠበቅ')}
            </p>
            <p className="mt-1 font-serif text-xl sm:text-2xl font-bold text-amber-700">
              {summary.pendingCount}
            </p>
            {(summary.totalPendingEtb ?? 0) > 0 && (
              <p className="text-[11px] text-ink-700 mt-0.5">
                {summary.totalPendingEtb?.toFixed(2)} {formatCurrency(summary.currency)}
              </p>
            )}
          </div>
          <div className="rounded-2xl border border-parchment-300 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase text-ink-700">
              {t('Rejected / Overdue', 'ውድቅ / ያለፈበት')}
            </p>
            <p className="mt-1 font-serif text-xl sm:text-2xl font-bold text-red-700">
              {(summary.rejectedCount ?? 0) + summary.overdueCount}
            </p>
          </div>
        </div>
      )}

      {/* 12-Month Compliance Grid */}
      <div className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-serif text-lg sm:text-xl font-bold text-burgundy-900">
            {t(
              `${selectedYear} E.C. Monthly Status (Meskerem – Nehase)`,
              `የ${selectedYear} ዓ.ም. ወርሃዊ ሁኔታ (መስከረም – ነሐሴ)`,
            )}
          </h2>
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-ink-700">
              {t('Year (E.C.):', 'ዓ.ም.፦')}
            </label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="min-h-[40px] rounded-xl border border-parchment-300 bg-parchment-50 px-3 py-1.5 text-sm font-semibold"
            >
              {[defaultEthDate.year - 1, defaultEthDate.year, defaultEthDate.year + 1].map(
                (yr) => (
                  <option key={yr} value={yr}>
                    {t(`${yr} E.C.`, `${yr} ዓ.ም.`)}
                  </option>
                ),
              )}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {checklist.map((item) => {
            const badge = statusBadge(item.status);
            const canSubmit =
              item.status === 'DUE' ||
              item.status === 'REJECTED' ||
              item.status === 'PENDING' ||
              item.status === 'OVERDUE';

            return (
              <div
                key={item.ethiopianMonth}
                className="rounded-xl border border-parchment-300 bg-parchment-50/60 p-3 flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-1">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-burgundy-900 truncate">
                      {item.ethiopianMonth}.{' '}
                      {lang === 'am' ? item.monthNameAm : item.monthNameEn}
                    </p>
                  </div>
                  {item.status === 'VERIFIED' || item.status === 'PAID' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-olive-800" />
                  ) : item.status === 'PENDING_VERIFICATION' ? (
                    <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                  ) : item.status === 'REJECTED' ? (
                    <XCircle className="h-4 w-4 shrink-0 text-red-600" />
                  ) : null}
                </div>

                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                  {canSubmit ? (
                    <button
                      type="button"
                      onClick={() =>
                        openSubmitModal(item.ethiopianYear, item.ethiopianMonth)
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-burgundy-800 hover:underline shrink-0"
                    >
                      <span>{t('Pay', 'ክፈል')}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-ink-700">
                      {item.amountEtb.toFixed(0)} {t('ETB', 'ብር')}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Personal Contribution History */}
      <div className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-6 shadow-sm">
        <h2 className="font-serif text-xl font-bold text-burgundy-900 mb-4">
          {t('Contribution History', 'የክፍያ ታሪክ')} ({contributions.length})
        </h2>

        {loading ? (
          <p className="text-sm text-ink-700">
            {t('Loading Mewacho records...', 'የመዋጮ መረጃ በመጫን ላይ...')}
          </p>
        ) : contributions.length === 0 ? (
          <p className="text-sm text-ink-700">
            {t(
              'No monthly Mewacho contributions have been submitted yet.',
              'እስካሁን የገባ የመዋጮ ክፍያ የለም።',
            )}
          </p>
        ) : (
          <>
            <div className="sm:hidden space-y-3">
              {contributions.map((c) => {
                const badge = statusBadge(c.status);
                return (
                  <div
                    key={c.id}
                    className="rounded-xl border border-parchment-300 bg-parchment-50 p-4 text-xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-burgundy-900">
                          {formatLocalizedEthiopianDate(
                            {
                              ethiopianYear: c.ethiopianYear,
                              ethiopianMonth: c.ethiopianMonth,
                            },
                            lang,
                          )}
                        </p>
                        {(c.paidAt || c.createdAt) && (
                          <p className="text-[11px] text-ink-700">
                            {t('Date:', 'ቀን፦')}{' '}
                            {formatIsoToEthiopian(c.paidAt ?? c.createdAt, lang)}
                          </p>
                        )}
                        <p className="font-bold text-sm mt-0.5">
                          {(c.amountEtb ?? c.amount).toFixed(2)}{' '}
                          {formatCurrency(c.currency)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <p className="text-ink-700">
                      {t('Channel:', 'መንገድ፦')}{' '}
                      <strong>
                        {formatPaymentMethodLabel(c.paymentMethod, lang)}
                      </strong>
                      {c.transactionRef ? ` · ${c.transactionRef}` : ''}
                    </p>
                    {c.notes && <p className="text-ink-700">{c.notes}</p>}
                    {c.hasReceipt && (
                      <button
                        type="button"
                        onClick={() => void openReceipt(c)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-parchment-300 bg-white px-3 py-1.5 font-semibold text-burgundy-900"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {t('View Receipt', 'ደረሰኝ ተመልከት')}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-parchment-300 text-xs uppercase text-ink-700">
                    <th className="py-2">{t('Ethiopian Month / Year', 'ወር / ዓ.ም.')}</th>
                    <th className="py-2">{t('Payment Channel', 'የክፍያ መንገድ')}</th>
                    <th className="py-2">{t('Ref ID', 'ማጣቀሻ')}</th>
                    <th className="py-2">{t('Amount', 'መጠን')}</th>
                    <th className="py-2">{t('Status', 'ሁኔታ')}</th>
                    <th className="py-2">{t('Receipt', 'ደረሰኝ')}</th>
                    <th className="py-2">{t('Notes', 'ማስታወሻ')}</th>
                  </tr>
                </thead>
                <tbody>
                  {contributions.map((c) => {
                    const badge = statusBadge(c.status);
                    return (
                      <tr
                        key={c.id}
                        className="border-b border-parchment-200 last:border-0"
                      >
                        <td className="py-3 font-medium">
                          <p>
                            {formatLocalizedEthiopianDate(
                              {
                                ethiopianYear: c.ethiopianYear,
                                ethiopianMonth: c.ethiopianMonth,
                              },
                              lang,
                            )}
                          </p>
                          {(c.paidAt || c.createdAt) && (
                            <p className="text-[11px] text-ink-700">
                              {formatIsoToEthiopian(c.paidAt ?? c.createdAt, lang)}
                            </p>
                          )}
                        </td>
                        <td className="py-3 text-xs font-semibold">
                          {formatPaymentMethodLabel(c.paymentMethod, lang)}
                        </td>
                        <td className="py-3 text-xs font-mono text-ink-700">
                          {c.transactionRef ?? c.receiptNumber ?? '—'}
                        </td>
                        <td className="py-3 font-semibold">
                          {(c.amountEtb ?? c.amount).toFixed(2)}{' '}
                          {formatCurrency(c.currency)}
                        </td>
                        <td className="py-3">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3">
                          {c.hasReceipt ? (
                            <button
                              type="button"
                              onClick={() => void openReceipt(c)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy-800 hover:underline"
                            >
                              <Receipt className="h-3.5 w-3.5" />
                              {t('View', 'እይ')}
                            </button>
                          ) : (
                            <span className="text-xs text-ink-700">—</span>
                          )}
                        </td>
                        <td className="py-3 text-xs text-ink-700">
                          {c.notes ?? '—'}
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

      {/* Submit Mewacho Payment Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-parchment-300 bg-parchment-50 p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-parchment-200 pb-3">
              <div>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-burgundy-900">
                  {t('Submit Mewacho Payment', 'የመዋጮ ክፍያ ማስገቢያ')}
                </h2>
                <p className="text-xs text-ink-700">
                  {t(
                    'Telebirr / CBE / M-PESA / Bank / Cash',
                    'ቴሌብር / የኢትዮጵያ ንግድ ባንክ / ኤም-ፔሳ / ባንክ / ጥሬ ገንዘብ',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-ink-700 hover:bg-parchment-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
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

              <div>
                <label className="block text-xs font-semibold text-ink-800 mb-1.5">
                  {t('Payment Method', 'የክፍያ መንገድ')}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {MEWACHO_PAYMENT_METHODS.map((method) => {
                    const active = paymentMethod === method;
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`min-h-[46px] rounded-xl border px-2.5 py-2 text-left text-xs transition-colors ${
                          active
                            ? 'border-burgundy-800 bg-burgundy-800 text-parchment-50 font-bold'
                            : 'border-parchment-300 bg-white text-ink-900 hover:bg-parchment-100'
                        }`}
                      >
                        <p className="truncate font-semibold">
                          {formatPaymentMethodLabel(method, lang)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-800">
                    {t('Amount (ETB)', 'መጠን (በብር)')}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    value={amountEtb}
                    onChange={(e) => setAmountEtb(e.target.value)}
                    required
                    className="mt-1 w-full min-h-[44px] rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-800">
                    {t('Transaction Ref / Receipt ID', 'የግብይት / የደረሰኝ ቁጥር')}{' '}
                    {methodMeta.requiresTransactionRef ? (
                      <span className="text-red-700">*</span>
                    ) : (
                      <span className="text-ink-600">
                        {t('(Optional)', '(አማራጭ)')}
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    required={methodMeta.requiresTransactionRef}
                    placeholder={
                      lang === 'am'
                        ? t('Transaction reference number', 'የግብይት ማጣቀሻ ቁጥር')
                        : methodMeta.refPlaceholder
                    }
                    className="mt-1 w-full min-h-[44px] rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-800">
                  {t(
                    'Receipt Screenshot / PDF (Optional, up to 10 MB)',
                    'የደረሰኝ ምስል / ፒዲኤፍ (አማራጭ፣ እስከ 10 ሜባ)',
                  )}
                </label>
                <label className="mt-1 flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-burgundy-800/40 bg-white px-3 py-2.5 text-xs font-semibold text-burgundy-900 hover:bg-parchment-100">
                  <Upload className="h-4 w-4 shrink-0" />
                  <span className="truncate">
                    {receiptFile
                      ? receiptFile.name
                      : t(
                          'Upload Telebirr / CBE confirmation screenshot',
                          'የቴሌብር / ባንክ ማረጋገጫ ፎቶ ይምረጡ',
                        )}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) =>
                      setReceiptFile(e.target.files?.[0] ?? null)
                    }
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-800">
                  {t('Notes (Optional)', 'ማስታወሻ (አማራጭ)')}
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t(
                    'Optional remark for the treasurer',
                    'ለሂሳብ ሹሙ አጭር ማስታወሻ',
                  )}
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-parchment-300 bg-white px-3 py-2 text-sm"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] rounded-xl border border-parchment-300 bg-white px-4 py-2 text-sm font-semibold text-ink-800"
                >
                  {t('Cancel', 'ሰርዝ')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] rounded-xl bg-burgundy-800 px-5 py-2 text-sm font-semibold text-parchment-50 hover:bg-burgundy-900 disabled:opacity-60"
                >
                  {submitting
                    ? t('Submitting...', 'በመላክ ላይ...')
                    : t('Submit Payment', 'ክፍያውን ላክ')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Authenticated Receipt Preview Modal */}
      {receiptPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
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

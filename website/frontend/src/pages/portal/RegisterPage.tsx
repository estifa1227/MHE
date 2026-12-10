import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CLERICAL_TITLE_PRESETS,
  MAHBERE_BRANDING,
  RegisterSchema,
  resolveClericalTitles,
} from '@mahbere/shared';
import type { z } from 'zod';
import { ArrowLeft, Globe } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { ThemeToggleButton } from '../../components/ThemeToggleButton';
import { ApiClientError, authApi } from '../../lib/api';

type RegisterForm = z.infer<typeof RegisterSchema>;

export function RegisterPage() {
  const { lang, toggleLang, t } = useLanguage();
  const [serverError, setServerError] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(RegisterSchema),
    defaultValues: {
      title: 'Dn.',
    },
  });

  const selectedTitle = watch('title');
  const resolvedTitle = resolveClericalTitles(selectedTitle);

  const onSubmit = async (values: RegisterForm) => {
    setServerError(null);
    try {
      const res = await authApi.register({
        email: values.email,
        password: values.password,
        fullName: values.fullName,
        ...(values.fullNameAm ? { fullNameAm: values.fullNameAm } : {}),
        ...(values.title ? { title: values.title } : {}),
        ...(values.phone ? { phone: values.phone } : {}),
        ...(values.serviceStartYear
          ? { serviceStartYear: Number(values.serviceStartYear) }
          : {}),
      });
      setSubmittedMessage(
        lang === 'am'
          ? 'ምዝገባዎ በተሳካ ሁኔታ ተልኳል። የግል መለያዎ ከመከፈቱ በፊት በአስተዳዳሪ መጽደቅ አለበት።'
          : res.message,
      );
    } catch (error) {
      setServerError(
        error instanceof ApiClientError
          ? error.message
          : t('Registration failed.', 'ምዝገባው አልተሳካም።'),
      );
    }
  };

  return (
    <div className="min-h-screen bg-parchment-100 flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-lg rounded-2xl border border-parchment-300 bg-parchment-50 p-6 sm:p-8 shadow-sm">
        <div className="flex items-center justify-end gap-2">
          <ThemeToggleButton className="h-9 w-9 rounded-full p-1.5" />
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-parchment-300 bg-white px-3 py-1 text-xs font-bold text-burgundy-900 hover:bg-parchment-100"
          >
            <Globe className="w-4 h-4 text-sacredGold-600 shrink-0" />
            {lang === 'am' ? 'English' : 'አማርኛ'}
          </button>
        </div>

        <div className="mt-2 flex flex-col items-center text-center">
          <img
            src="/icons/mahbere-logo.png"
            alt={t(MAHBERE_BRANDING.fullNameEn, MAHBERE_BRANDING.fullNameAm)}
            className="h-16 w-16 rounded-full object-cover border-2 border-[#B8860B] bg-white shadow-md"
          />
          <p className="mt-3 text-xs font-semibold text-burgundy-800">
            {t(MAHBERE_BRANDING.fullNameEn, MAHBERE_BRANDING.fullNameAm)}
          </p>
          <h1 className="mt-1.5 font-serif text-2xl sm:text-3xl font-bold text-burgundy-900">
            {t('Deacon Registration', 'የዲያቆናት ምዝገባ')}
          </h1>
          <p className="mt-1 text-xs text-ink-700">
            {t(
              'New accounts start as pending until approved by a Mahbere administrator.',
              'አዳዲስ መለያዎች በማኅበሩ አስተዳዳሪ እስኪጸድቁ ድረስ በመጠባበቅ ላይ ይቆያሉ።',
            )}
          </p>
        </div>

        {submittedMessage ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-olive-700/40 bg-olive-800/10 p-4 text-sm text-olive-900">
              {submittedMessage}
            </div>
            <Link
              to="/portal/login"
              className="block w-full text-center rounded-xl bg-burgundy-800 py-2.5 text-sm font-semibold text-parchment-50 hover:bg-burgundy-900"
            >
              {t('Return to Sign In', 'ወደ መግቢያ ገጽ ይመለሱ')}
            </Link>
          </div>
        ) : (
          <>
            {serverError && (
              <div className="mt-5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800">
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink-800">
                  {t('Clerical Title', 'የክህነት ማዕረግ')}
                </label>
                <select
                  {...register('title')}
                  className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3.5 py-2 text-sm font-medium text-burgundy-900"
                >
                  {CLERICAL_TITLE_PRESETS.map((preset) => (
                    <option key={preset.valueEn} value={preset.valueEn}>
                      {lang === 'am' ? preset.labelAm : preset.labelEn}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-ink-700">
                  {t(
                    'Your clerical title (Dn.) is added automatically',
                    'የክህነት ማዕረግዎ (ዲ/ን) በራስ-ሰር ይጨመራል',
                  )}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-ink-800">
                    {t('Full Name (English) *', 'ሙሉ ስም (በእንግሊዝኛ) *')}
                  </label>
                  <div className="mt-1 flex items-stretch rounded-xl border border-parchment-300 bg-white overflow-hidden focus-within:border-burgundy-800">
                    <span className="inline-flex items-center border-r border-parchment-300 bg-parchment-200/80 px-2.5 text-xs font-bold text-burgundy-900 select-none shrink-0">
                      {resolvedTitle.en}
                    </span>
                    <input
                      type="text"
                      placeholder={t('Temesgen Abebe', 'ተመስገን አበበ')}
                      {...register('fullName')}
                      className="w-full min-w-0 bg-transparent px-3 py-2 text-sm focus:outline-none"
                    />
                  </div>
                  {errors.fullName && (
                    <p className="mt-1 text-xs text-red-700">
                      {errors.fullName.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-800">
                    {t('Full Name (Amharic)', 'ሙሉ ስም (በአማርኛ)')}
                  </label>
                  <div className="mt-1 flex items-stretch rounded-xl border border-parchment-300 bg-white overflow-hidden focus-within:border-burgundy-800">
                    <span className="inline-flex items-center border-r border-parchment-300 bg-parchment-200/80 px-2.5 text-xs font-bold text-burgundy-900 select-none shrink-0">
                      {resolvedTitle.am}
                    </span>
                    <input
                      type="text"
                      placeholder="ተመስገን አበበ"
                      {...register('fullNameAm')}
                      className="w-full min-w-0 bg-transparent px-3 py-2 text-sm focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-800">
                  {t('Email Address *', 'ኢሜይል አድራሻ *')}
                </label>
                <input
                  type="email"
                  {...register('email')}
                  className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3.5 py-2 text-sm"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-red-700">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-ink-800">
                    {t('Phone Number (Private)', 'ስልክ ቁጥር (የግል)')}
                  </label>
                  <input
                    type="tel"
                    {...register('phone')}
                    className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-800">
                    {t('Service Start Year (E.C.)', 'የአገልግሎት መጀመሪያ ዓመት (ዓ.ም.)')}
                  </label>
                  <input
                    type="number"
                    {...register('serviceStartYear', {
                      setValueAs: (v) => (v === '' ? undefined : Number(v)),
                    })}
                    className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-800">
                  {t('Password (min 8 characters) *', 'የይለፍ ቃል (ቢያንስ 8 ፊደላት) *')}
                </label>
                <input
                  type="password"
                  {...register('password')}
                  className="mt-1 w-full rounded-xl border border-parchment-300 bg-white px-3.5 py-2 text-sm"
                />
                {errors.password && (
                  <p className="mt-1 text-xs text-red-700">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-xl bg-burgundy-800 py-2.5 text-sm font-semibold text-parchment-50 hover:bg-burgundy-900 disabled:opacity-60"
              >
                {isSubmitting
                  ? t('Submitting...', 'በመላክ ላይ...')
                  : t('Submit Registration', 'ምዝገባውን ላክ')}
              </button>
            </form>
          </>
        )}

        <div className="mt-6 flex items-center justify-between text-xs text-ink-700 border-t border-parchment-200 pt-4">
          <Link to="/" className="inline-flex items-center gap-1 hover:text-burgundy-800">
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>{t('Public Website', 'ዋና ድረ-ገጽ')}</span>
          </Link>
          <Link
            to="/portal/login"
            className="font-semibold text-burgundy-800 hover:underline"
          >
            {t('Already approved? Sign In', 'መለያ አለዎት? ይግቡ')}
          </Link>
        </div>
      </div>
    </div>
  );
}

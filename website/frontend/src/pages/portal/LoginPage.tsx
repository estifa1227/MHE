import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LoginSchema, MAHBERE_BRANDING } from '@mahbere/shared';
import type { z } from 'zod';
import { ArrowLeft, Globe } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { ThemeToggleButton } from '../../components/ThemeToggleButton';
import { ApiClientError } from '../../lib/api';

type LoginForm = z.infer<typeof LoginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const { lang, toggleLang, t } = useLanguage();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(LoginSchema),
  });

  const onSubmit = async (values: LoginForm) => {
    setServerError(null);
    try {
      const user = await login(values.email, values.password);
      if (user.status !== 'APPROVED') {
        navigate('/portal/status');
        return;
      }
      navigate(user.role === 'ADMIN' ? '/admin' : '/dashboard');
    } catch (error) {
      setServerError(
        error instanceof ApiClientError
          ? error.message
          : t('Unable to sign in right now.', 'በአሁኑ ጊዜ መግባት አልተቻለም።'),
      );
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-parchment-100 to-parchment-200/70 flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md rounded-3xl border border-parchment-300 bg-parchment-50 p-6 sm:p-8 shadow-xl relative">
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
            {t('Deacon & Admin Portal', 'የዲያቆናት እና የአስተዳዳሪ መግቢያ')}
          </h1>
          <p className="mt-1 text-xs text-ink-700">
            {t(
              `Private access for approved ${MAHBERE_BRANDING.fullNameEn} members`,
              `ለተፈቀደላቸው የ${MAHBERE_BRANDING.fullNameAm} አባላት ብቻ`,
            )}
          </p>
        </div>

        {serverError && (
          <div className="mt-5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-ink-800">
              {t('Email Address', 'ኢሜይል አድራሻ')}
            </label>
            <input
              type="email"
              {...register('email')}
              className="mt-1 w-full min-h-[44px] rounded-xl border border-parchment-300 bg-white px-3.5 py-2.5 text-sm focus:border-burgundy-800 focus:outline-none"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-red-700">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-800">
              {t('Password', 'የይለፍ ቃል')}
            </label>
            <input
              type="password"
              {...register('password')}
              className="mt-1 w-full min-h-[44px] rounded-xl border border-parchment-300 bg-white px-3.5 py-2.5 text-sm focus:border-burgundy-800 focus:outline-none"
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
            className="w-full min-h-[46px] rounded-xl bg-burgundy-800 py-2.5 text-sm font-semibold text-parchment-50 shadow-sm hover:bg-burgundy-900 disabled:opacity-60 transition-colors"
          >
            {isSubmitting
              ? t('Signing in...', 'በመግባት ላይ...')
              : t('Sign In', 'ግባ')}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-between text-xs text-ink-700 border-t border-parchment-200 pt-4">
          <Link to="/portal/register" className="font-semibold text-burgundy-800 hover:underline">
            {t('Register as a Deacon', 'እንደ ዲያቆን ይመዝገቡ')}
          </Link>
          <Link to="/" className="inline-flex items-center gap-1 hover:underline">
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>{t('Public Website', 'ዋና ድረ-ገጽ')}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

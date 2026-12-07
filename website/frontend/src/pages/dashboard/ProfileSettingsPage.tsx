import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CLERICAL_TITLE_PRESETS,
  ChangePasswordSchema,
  UpdateOwnProfileSchema,
  resolveClericalTitles,
  stripDeaconTitlePrefix,
} from '@mahbere/shared';
import type { z } from 'zod';
import { ShieldCheck, UserCog } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { ApiClientError, authApi, deaconApi } from '../../lib/api';

type ProfileForm = z.infer<typeof UpdateOwnProfileSchema>;
type PasswordForm = z.infer<typeof ChangePasswordSchema>;

export function ProfileSettingsPage() {
  const { user, refreshProfile } = useAuth();
  const { lang, t } = useLanguage();
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isDeaconProfile =
    user?.role !== 'ADMIN' || Boolean(user?.title || user?.titleAm);

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(UpdateOwnProfileSchema),
    defaultValues: {
      fullName: isDeaconProfile
        ? stripDeaconTitlePrefix(user?.fullName ?? '', [user?.title])
        : (user?.fullName ?? ''),
      fullNameAm: user?.fullNameAm
        ? isDeaconProfile
          ? stripDeaconTitlePrefix(user.fullNameAm, [user?.titleAm])
          : user.fullNameAm
        : '',
      title: user?.title ?? (isDeaconProfile ? 'Dn.' : null),
      phone: user?.phone ?? '',
      telegramNotificationsEnabled: user?.telegramNotificationsEnabled ?? true,
      publicBio: user?.publicBio ?? '',
      publicBioAm: user?.publicBioAm ?? '',
    },
  });

  const selectedTitle = profileForm.watch('title');
  const resolvedTitle = resolveClericalTitles(selectedTitle, user?.titleAm);

  const passwordForm = useForm<PasswordForm>({
    resolver: zodResolver(ChangePasswordSchema),
  });

  const saveProfile = async (values: ProfileForm) => {
    setProfileMsg(null);
    setErrorMsg(null);
    try {
      await deaconApi.updateProfile({
        ...values,
        fullNameAm: values.fullNameAm || null,
        phone: values.phone || null,
        publicBio: values.publicBio || null,
        publicBioAm: values.publicBioAm || null,
      });
      await refreshProfile();
      setProfileMsg(
        t('Profile updated successfully.', 'መገለጫዎ በተሳካ ሁኔታ ተዘምኗል።'),
      );
    } catch (error) {
      setErrorMsg(
        error instanceof ApiClientError
          ? error.message
          : t('Update failed.', 'ማዘመን አልተሳካም።'),
      );
    }
  };

  const changePassword = async (values: PasswordForm) => {
    setPasswordMsg(null);
    setErrorMsg(null);
    try {
      const res = await authApi.changePassword(values);
      passwordForm.reset();
      setPasswordMsg(res.message);
    } catch (error) {
      setErrorMsg(
        error instanceof ApiClientError
          ? error.message
          : t('Password update failed.', 'የይለፍ ቃል መቀየር አልተሳካም።'),
      );
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-burgundy-900 to-burgundy-950 p-5 text-parchment-50 shadow-md flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sacredGold-400">
          <UserCog className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-serif text-xl sm:text-3xl font-bold">
            {t('Profile & Security Settings', 'የመገለጫ እና የደህንነት ቅንብሮች')}
          </h1>
          <p className="text-xs text-parchment-200/85 mt-0.5">
            {t(
              'Update your personal info, Telegram preference & password',
              'የግል መረጃዎን፣ የቴሌግራም ማሳወቂያ እና የይለፍ ቃልዎን ያዘምኑ',
            )}
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      <div className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-6 shadow-sm">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-burgundy-900">
          {t('Personal Profile', 'የግል መገለጫ')}
        </h2>
        {profileMsg && (
          <p className="mt-2 text-xs font-semibold text-olive-800">{profileMsg}</p>
        )}

        <form
          onSubmit={profileForm.handleSubmit(saveProfile)}
          className="mt-4 space-y-4"
        >
          {isDeaconProfile && (
            <div>
              <label className="block text-xs font-semibold">
                {t('Clerical Title', 'የክህነት ማዕረግ')}
              </label>
              <select
                {...profileForm.register('title')}
                className="mt-1 w-full min-h-[44px] rounded-xl border border-parchment-300 bg-parchment-50 px-3 py-2 text-sm font-medium text-burgundy-900"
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
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold">
                {t('Full Name (English)', 'ሙሉ ስም (በእንግሊዝኛ)')}
              </label>
              <div className="mt-1 flex items-stretch rounded-xl border border-parchment-300 bg-parchment-50 overflow-hidden focus-within:border-burgundy-800">
                {isDeaconProfile && (
                  <span className="inline-flex items-center border-r border-parchment-300 bg-parchment-200/80 px-2.5 text-xs font-bold text-burgundy-900 select-none shrink-0">
                    {resolvedTitle.en}
                  </span>
                )}
                <input
                  type="text"
                  {...profileForm.register('fullName')}
                  className="w-full min-w-0 min-h-[44px] bg-transparent px-3 py-2 text-sm focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold">
                {t('Full Name (Amharic)', 'ሙሉ ስም (በአማርኛ)')}
              </label>
              <div className="mt-1 flex items-stretch rounded-xl border border-parchment-300 bg-parchment-50 overflow-hidden focus-within:border-burgundy-800">
                {isDeaconProfile && (
                  <span className="inline-flex items-center border-r border-parchment-300 bg-parchment-200/80 px-2.5 text-xs font-bold text-burgundy-900 select-none shrink-0">
                    {resolvedTitle.am}
                  </span>
                )}
                <input
                  type="text"
                  {...profileForm.register('fullNameAm')}
                  className="w-full min-w-0 min-h-[44px] bg-transparent px-3 py-2 text-sm focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold">
                {t('Phone Number (Private)', 'ስልክ ቁጥር (የግል)')}
              </label>
              <input
                type="tel"
                {...profileForm.register('phone')}
                className="mt-1 w-full min-h-[44px] rounded-xl border border-parchment-300 bg-parchment-50 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2.5 sm:pt-6 text-sm cursor-pointer">
              <input
                type="checkbox"
                {...profileForm.register('telegramNotificationsEnabled')}
                className="h-4 w-4 accent-burgundy-800"
              />
              <span>
                {t(
                  'Receive Telegram Zikr Tera reminders',
                  'የዝክረ ተራ ማሳወቂያዎችን በቴሌግራም ተቀበል',
                )}
              </span>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold">
                {t('Bio (English)', 'መግለጫ (በእንግሊዝኛ)')}
              </label>
              <textarea
                rows={3}
                {...profileForm.register('publicBio')}
                className="mt-1 w-full rounded-xl border border-parchment-300 bg-parchment-50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold">
                {t('Bio (Amharic)', 'መግለጫ (በአማርኛ)')}
              </label>
              <textarea
                rows={3}
                {...profileForm.register('publicBioAm')}
                className="mt-1 w-full rounded-xl border border-parchment-300 bg-parchment-50 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={profileForm.formState.isSubmitting}
            className="w-full sm:w-auto min-h-[44px] rounded-xl bg-burgundy-800 px-5 py-2.5 text-sm font-semibold text-parchment-50 hover:bg-burgundy-900"
          >
            {t('Save Profile', 'መገለጫ አስቀምጥ')}
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-parchment-300 bg-white p-4 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-olive-800" />
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-burgundy-900">
            {t('Change Password', 'የይለፍ ቃል ቀይር')}
          </h2>
        </div>
        {passwordMsg && (
          <p className="mt-2 text-xs font-semibold text-olive-800">
            {passwordMsg}
          </p>
        )}

        <form
          onSubmit={passwordForm.handleSubmit(changePassword)}
          className="mt-4 max-w-md space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold">
              {t('Current Password', 'የአሁኑ የይለፍ ቃል')}
            </label>
            <input
              type="password"
              {...passwordForm.register('currentPassword')}
              className="mt-1 w-full min-h-[44px] rounded-xl border border-parchment-300 bg-parchment-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">
              {t('New Password', 'አዲስ የይለፍ ቃል')}
            </label>
            <input
              type="password"
              {...passwordForm.register('newPassword')}
              className="mt-1 w-full min-h-[44px] rounded-xl border border-parchment-300 bg-parchment-50 px-3 py-2 text-sm"
            />
            {passwordForm.formState.errors.newPassword && (
              <p className="mt-1 text-xs text-red-700">
                {passwordForm.formState.errors.newPassword.message}
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={passwordForm.formState.isSubmitting}
            className="w-full sm:w-auto min-h-[44px] rounded-xl bg-olive-800 px-5 py-2.5 text-sm font-semibold text-parchment-50 hover:bg-olive-900"
          >
            {t('Update Password', 'የይለፍ ቃል አዘምን')}
          </button>
        </form>
      </div>
    </div>
  );
}

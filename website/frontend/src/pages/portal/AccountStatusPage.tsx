import { Navigate, useNavigate } from 'react-router-dom';
import { Clock, ShieldAlert } from 'lucide-react';
import { MAHBERE_BRANDING, formatDomainStatusLabel } from '@mahbere/shared';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';

export function AccountStatusPage() {
  const { user, loading, logout } = useAuth();
  const { lang, t } = useLanguage();
  const navigate = useNavigate();

  if (loading) return null;
  if (!user) return <Navigate to="/portal/login" replace />;
  if (user.status === 'APPROVED') {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/dashboard'} replace />;
  }

  const handleLogout = async () => {
    await logout();
    navigate('/portal/login');
  };

  return (
    <div className="min-h-screen bg-parchment-100 flex items-center justify-center px-4">
      <div className="max-w-md w-full rounded-2xl border border-parchment-300 bg-parchment-50 p-8 text-center shadow-sm">
        <img
          src="/icons/mahbere-logo.png"
          alt={t(MAHBERE_BRANDING.fullNameEn, MAHBERE_BRANDING.fullNameAm)}
          className="mx-auto h-14 w-14 rounded-full object-cover border border-[#B8860B] bg-white shadow-sm"
        />
        <p className="mt-2.5 text-xs font-semibold text-burgundy-800">
          {t(MAHBERE_BRANDING.fullNameEn, MAHBERE_BRANDING.fullNameAm)}
        </p>
        <div className="mx-auto mt-3 flex h-11 w-11 items-center justify-center rounded-full bg-sacredGold-500/20 text-burgundy-900">
          {user.status === 'PENDING' ? (
            <Clock className="h-6 w-6" />
          ) : (
            <ShieldAlert className="h-6 w-6 text-red-700" />
          )}
        </div>
        <h1 className="mt-4 font-serif text-2xl font-bold text-burgundy-900">
          {t('Account Status:', 'የመለያ ሁኔታ፦')}{' '}
          {formatDomainStatusLabel(user.status, lang)}
        </h1>
        <p className="mt-2 text-sm text-ink-700">
          {user.status === 'PENDING'
            ? t(
                'Your deacon account is awaiting administrator approval. Private dashboard, Zikr Tera schedules, and Telegram linking remain locked until approved.',
                'የዲያቆን መለያዎ የአስተዳዳሪ ማረጋገጫ በመጠባበቅ ላይ ነው። እስኪጸድቅ ድረስ የግል ዳሽቦርዱ፣ የዝክረ ተራ መርሐ ግብሩ እና የቴሌግራም ማገናኛ ተዘግተው ይቆያሉ።',
              )
            : t(
                'Your account is currently restricted from accessing private Mahbere resources. Please contact an administrator.',
                'መለያዎ በአሁኑ ጊዜ የማኅበሩን የግል ገጾች እንዳይጠቀም ታግዷል። እባክዎ የማኅበሩን አስተዳዳሪ ያነጋግሩ።',
              )}
        </p>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="mt-6 w-full rounded-xl bg-burgundy-800 py-2.5 text-sm font-semibold text-parchment-50 hover:bg-burgundy-900"
        >
          {t('Sign Out', 'ውጣ')}
        </button>
      </div>
    </div>
  );
}

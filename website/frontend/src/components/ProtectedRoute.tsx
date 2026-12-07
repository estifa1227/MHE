import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import {
  getCurrentEthiopianDateInAddisAbaba,
  type Role,
  type YearlyCommitteeRole,
} from '@mahbere/shared';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';

export function ProtectedRoute({
  children,
  allowedRoles,
  requiredCommitteeRole,
}: {
  children: ReactNode;
  allowedRoles?: Role[];
  requiredCommitteeRole?: YearlyCommitteeRole;
}) {
  const { user, loading } = useAuth();
  const { t } = useLanguage();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-parchment-100 text-ink-800 text-sm">
        {t('Verifying session...', 'ማረጋገጫ በመፈተሽ ላይ...')}
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/portal/login" replace />;
  }

  if (user.status !== 'APPROVED') {
    return <Navigate to="/portal/status" replace />;
  }

  if (requiredCommitteeRole) {
    const currentEthYear = getCurrentEthiopianDateInAddisAbaba().year;
    const isAdmin = user.role === 'ADMIN';
    const isLegacyOfficer =
      requiredCommitteeRole === 'ATTENDANCE_CONTROLLER' &&
      user.role === 'ATTENDANCE_OFFICER';
    const hasActiveTerm = Boolean(
      user.activeCommittees?.some(
        (c) =>
          c.committeeRole === requiredCommitteeRole &&
          c.status === 'ACTIVE' &&
          c.ethiopianYear === currentEthYear,
      ),
    );
    if (!isAdmin && !isLegacyOfficer && !hasActiveTerm) {
      return <Navigate to="/dashboard" replace />;
    }
    return <>{children}</>;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

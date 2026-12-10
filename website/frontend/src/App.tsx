import { Suspense, lazy, type ComponentType } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LanguageProvider, useLanguage } from './i18n/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { SiteIdentityProvider } from './context/SiteIdentityContext';
import { PublicLayout } from './components/PublicLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { InstallAppPrompt } from './components/InstallAppPrompt';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ScrollToTop } from './components/ScrollToTop';

import { HomePage } from './pages/public/HomePage';
import { AboutPage } from './pages/public/AboutPage';
import { MissionPage } from './pages/public/MissionPage';
import { DeaconsPage } from './pages/public/DeaconsPage';
import { ActivitiesPage } from './pages/public/ActivitiesPage';
import { NewsPage } from './pages/public/NewsPage';
import { GalleryPage } from './pages/public/GalleryPage';
import { ContactPage } from './pages/public/ContactPage';
import { DailyCalendarPage } from './pages/public/DailyCalendarPage';

function lazyNamed<T extends Record<string, ComponentType<any>>>(
  loader: () => Promise<T>,
  exportName: keyof T,
) {
  return lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] };
  });
}

const DashboardLayout = lazyNamed(
  () => import('./components/DashboardLayout'),
  'DashboardLayout',
);

const LoginPage = lazyNamed(() => import('./pages/portal/LoginPage'), 'LoginPage');
const RegisterPage = lazyNamed(
  () => import('./pages/portal/RegisterPage'),
  'RegisterPage',
);
const AccountStatusPage = lazyNamed(
  () => import('./pages/portal/AccountStatusPage'),
  'AccountStatusPage',
);

const DeaconOverviewPage = lazyNamed(
  () => import('./pages/dashboard/DeaconOverviewPage'),
  'DeaconOverviewPage',
);
const DeaconLibraryPage = lazyNamed(
  () => import('./pages/dashboard/DeaconLibraryPage'),
  'DeaconLibraryPage',
);
const MyMewachoPage = lazyNamed(
  () => import('./pages/dashboard/MyMewachoPage'),
  'MyMewachoPage',
);
const MyZikrTeraPage = lazyNamed(
  () => import('./pages/dashboard/MyZikrTeraPage'),
  'MyZikrTeraPage',
);
const ProfileSettingsPage = lazyNamed(
  () => import('./pages/dashboard/ProfileSettingsPage'),
  'ProfileSettingsPage',
);
const TelegramLinkPage = lazyNamed(
  () => import('./pages/dashboard/TelegramLinkPage'),
  'TelegramLinkPage',
);
const MyAttendancePage = lazyNamed(
  () => import('./pages/dashboard/MyAttendancePage'),
  'MyAttendancePage',
);
const AttendanceManagementPage = lazyNamed(
  () => import('./pages/dashboard/AttendanceManagementPage'),
  'AttendanceManagementPage',
);

const AdminOverviewPage = lazyNamed(
  () => import('./pages/admin/AdminOverviewPage'),
  'AdminOverviewPage',
);
const AdminDeaconsPage = lazyNamed(
  () => import('./pages/admin/AdminDeaconsPage'),
  'AdminDeaconsPage',
);
const AdminZikrTeraPage = lazyNamed(
  () => import('./pages/admin/AdminZikrTeraPage'),
  'AdminZikrTeraPage',
);
const AdminMewachoPage = lazyNamed(
  () => import('./pages/admin/AdminMewachoPage'),
  'AdminMewachoPage',
);
const AdminLibraryPage = lazyNamed(
  () => import('./pages/admin/AdminLibraryPage'),
  'AdminLibraryPage',
);
const AdminDailyLiturgicalPage = lazyNamed(
  () => import('./pages/admin/AdminDailyLiturgicalPage'),
  'AdminDailyLiturgicalPage',
);
const AdminSiteIdentityPage = lazyNamed(
  () => import('./pages/admin/AdminSiteIdentityPage'),
  'AdminSiteIdentityPage',
);
const AdminContentPage = lazyNamed(
  () => import('./pages/admin/AdminContentPage'),
  'AdminContentPage',
);
const AdminNotificationsPage = lazyNamed(
  () => import('./pages/admin/AdminNotificationsPage'),
  'AdminNotificationsPage',
);
const AdminAuditLogsPage = lazyNamed(
  () => import('./pages/admin/AdminAuditLogsPage'),
  'AdminAuditLogsPage',
);
const AdminCommitteePage = lazyNamed(
  () => import('./pages/admin/AdminCommitteePage'),
  'AdminCommitteePage',
);

function RouteLoadingFallback() {
  const { t } = useLanguage();
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 py-16 text-center"
    >
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-burgundy-800 border-t-sacredGold-500" />
      <p className="text-sm font-medium text-burgundy-900">
        {t('Loading workspace…', 'በመጫን ላይ…')}
      </p>
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <SiteIdentityProvider>
          <AuthProvider>
            <ErrorBoundary>
              <BrowserRouter>
                <ScrollToTop />
                <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
            {/* Public Website Routes */}
            <Route path="/" element={<PublicLayout><HomePage /></PublicLayout>} />
            <Route path="/about" element={<PublicLayout><AboutPage /></PublicLayout>} />
            <Route path="/mission" element={<PublicLayout><MissionPage /></PublicLayout>} />
            <Route path="/deacons" element={<PublicLayout><DeaconsPage /></PublicLayout>} />
            <Route path="/activities" element={<PublicLayout><ActivitiesPage /></PublicLayout>} />
            <Route path="/news" element={<PublicLayout><NewsPage /></PublicLayout>} />
            <Route path="/news/:slug" element={<PublicLayout><NewsPage /></PublicLayout>} />
            <Route path="/gallery" element={<PublicLayout><GalleryPage /></PublicLayout>} />
            <Route path="/contact" element={<PublicLayout><ContactPage /></PublicLayout>} />
            <Route path="/daily-calendar" element={<PublicLayout><DailyCalendarPage /></PublicLayout>} />

            {/* Private Portal Entry (not linked in public navbar) */}
            <Route path="/portal/login" element={<LoginPage />} />
            <Route path="/portal/register" element={<RegisterPage />} />
            <Route path="/portal/status" element={<AccountStatusPage />} />

            {/* Private Approved Deacon Dashboard */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardLayout><DeaconOverviewPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/zikr-tera"
              element={
                <ProtectedRoute>
                  <DashboardLayout><MyZikrTeraPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/library"
              element={
                <ProtectedRoute>
                  <DashboardLayout><DeaconLibraryPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/mewacho"
              element={
                <ProtectedRoute>
                  <DashboardLayout><MyMewachoPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/profile"
              element={
                <ProtectedRoute>
                  <DashboardLayout><ProfileSettingsPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/telegram"
              element={
                <ProtectedRoute>
                  <DashboardLayout><TelegramLinkPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/my-attendance"
              element={
                <ProtectedRoute>
                  <DashboardLayout><MyAttendancePage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/finance-control"
              element={
                <ProtectedRoute requiredCommitteeRole="FINANCE_CONTROLLER">
                  <DashboardLayout><AdminMewachoPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/attendance"
              element={
                <ProtectedRoute requiredCommitteeRole="ATTENDANCE_CONTROLLER">
                  <DashboardLayout><AttendanceManagementPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />

            {/* Admin Management Dashboard */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <DashboardLayout><AdminOverviewPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/deacons"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <DashboardLayout><AdminDeaconsPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/committee"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <DashboardLayout><AdminCommitteePage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/zikr-tera"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <DashboardLayout><AdminZikrTeraPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/mewacho"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <DashboardLayout><AdminMewachoPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/library"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <DashboardLayout><AdminLibraryPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/daily-liturgical"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <DashboardLayout><AdminDailyLiturgicalPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/site-identity"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <DashboardLayout><AdminSiteIdentityPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/content"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <DashboardLayout><AdminContentPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/notifications"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <DashboardLayout><AdminNotificationsPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/audit-logs"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <DashboardLayout><AdminAuditLogsPage /></DashboardLayout>
                </ProtectedRoute>
              }
            />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
            <InstallAppPrompt />
          </BrowserRouter>
          </ErrorBoundary>
        </AuthProvider>
      </SiteIdentityProvider>
    </LanguageProvider>
    </ThemeProvider>
  );
}
export default App;

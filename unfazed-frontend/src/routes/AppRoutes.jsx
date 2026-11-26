import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Spinner from '../components/ui/Spinner';

// Lazy-loaded page components
const HomePage               = lazy(() => import('../pages/HomePage'));
const LoginPage              = lazy(() => import('../pages/auth/LoginPage'));
const RegisterPage           = lazy(() => import('../pages/auth/RegisterPage'));
const DashboardPage          = lazy(() => import('../pages/dashboard/DashboardPage'));
const EditProfilePage        = lazy(() => import('../pages/therapist/EditProfilePage'));
const AvailabilityPage       = lazy(() => import('../pages/therapist/AvailabilityPage'));
const CalendarPage           = lazy(() => import('../pages/therapist/CalendarPage'));
const ClientsPage            = lazy(() => import('../pages/therapist/ClientsPage'));
const ClientDetailPage       = lazy(() => import('../pages/therapist/ClientDetailPage'));
const PaymentsPage           = lazy(() => import('../pages/therapist/PaymentsPage'));
const NotesPage              = lazy(() => import('../pages/therapist/NotesPage'));
const AnalyticsPage          = lazy(() => import('../pages/therapist/AnalyticsPage'));
const SubscriptionPlansPage  = lazy(() => import('../pages/therapist/SubscriptionPlansPage'));
const SharedNotesPage        = lazy(() => import('../pages/client/SharedNotesPage'));
const ChatPage               = lazy(() => import('../pages/chat/ChatPage'));
const IntakePage             = lazy(() => import('../pages/intake/IntakePage'));
const BookingConfirmationPage = lazy(() => import('../pages/booking/BookingConfirmationPage'));
const PublicProfilePage      = lazy(() => import('../pages/public/PublicProfilePage'));
const TherapistDirectoryPage = lazy(() => import('../pages/public/TherapistDirectoryPage'));

const LoadingFallback = () => (
  <div className="flex h-screen items-center justify-center">
    <Spinner size="lg" />
  </div>
);

// ── Route Guards ─────────────────────────────────────────────────────────────
const ProtectedRoute = () => {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <LoadingFallback />;
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
};

const GuestRoute = () => {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  return !isAuthenticated ? <Outlet /> : <Navigate to="/dashboard" replace />;
};

const TherapistRoute = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <LoadingFallback />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.role !== 'therapist') return <Navigate to="/dashboard" replace />;
  return <Outlet />;
};

// ── Application Route Tree ───────────────────────────────────────────────────
const AppRoutes = () => (
  <Suspense fallback={<LoadingFallback />}>
    <Routes>
      {/* Public Pages */}
      <Route path="/" element={<HomePage />} />
      <Route path="/therapists" element={<TherapistDirectoryPage />} />
      <Route path="/booking/confirmed/:sessionId" element={<BookingConfirmationPage />} />
      <Route path="/intake/:token" element={<IntakePage />} />

      {/* Guest-only Auth Pages */}
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      {/* Authenticated Dashboard */}
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/my-notes" element={<SharedNotesPage />} />
      </Route>

      {/* Therapist Practice Management */}
      <Route element={<TherapistRoute />}>
        <Route path="/clients" element={<ClientsPage />} />
        <Route path="/clients/:id" element={<ClientDetailPage />} />
        <Route path="/notes" element={<NotesPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/availability" element={<AvailabilityPage />} />
        <Route path="/payments" element={<PaymentsPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/subscription" element={<SubscriptionPlansPage />} />
        <Route path="/subscriptions" element={<SubscriptionPlansPage />} />
        <Route path="/profile" element={<EditProfilePage />} />
        <Route path="/profile/edit" element={<EditProfilePage />} />
      </Route>

      {/* Branded Public Profile (supports both /dr-:slug and /:slug) */}
      <Route path="/dr-:slug" element={<PublicProfilePage />} />
      <Route path="/:slug" element={<PublicProfilePage />} />

      {/* 404 Fallback */}
      <Route
        path="*"
        element={
          <div className="flex h-screen flex-col items-center justify-center gap-4">
            <h1 className="text-4xl font-bold text-gray-800">404</h1>
            <p className="text-gray-500">Page not found</p>
          </div>
        }
      />
    </Routes>
  </Suspense>
);

export default AppRoutes;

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
const PublicProfilePage      = lazy(() => import('../pages/public/PublicProfilePage'));
const TherapistDirectoryPage = lazy(() => import('../pages/public/TherapistDirectoryPage'));

const LoadingFallback = () => (
  <div className="flex h-screen items-center justify-center">
    <Spinner size="lg" />
  </div>
);

// ── Guards ──────────────────────────────────────────────────────────────────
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

// ── Route tree ───────────────────────────────────────────────────────────────
const AppRoutes = () => (
  <Suspense fallback={<LoadingFallback />}>
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<HomePage />} />
      <Route path="/therapists" element={<TherapistDirectoryPage />} />
      <Route path="/dr-:slug" element={<PublicProfilePage />} />

      {/* Guest-only Routes */}
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      {/* Authenticated Routes (both client and therapist) */}
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<DashboardPage />} />
      </Route>

      {/* Therapist-only Routes */}
      <Route element={<TherapistRoute />}>
        <Route path="/profile/edit" element={<EditProfilePage />} />
      </Route>

      {/* 404 Catch-all */}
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

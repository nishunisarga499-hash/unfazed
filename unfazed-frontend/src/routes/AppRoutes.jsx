/**
 * AppRoutes.jsx – Centralised route definitions with auth guards.
 */
import React from 'react';
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const HomePage     = () => <div className="flex h-screen items-center justify-center"><h1 className="text-3xl font-bold text-primary-600">🧠 Unfazed – Coming Soon</h1></div>;
const LoginPage    = () => <div className="flex h-screen items-center justify-center"><h1 className="text-2xl font-semibold">Login Page (Module 1)</h1></div>;
const RegisterPage = () => <div className="flex h-screen items-center justify-center"><h1 className="text-2xl font-semibold">Register Page (Module 1)</h1></div>;
const DashboardPage= () => <div className="flex h-screen items-center justify-center"><h1 className="text-2xl font-semibold">Dashboard (Module 1)</h1></div>;
const NotFoundPage = () => <div className="flex h-screen items-center justify-center"><h1 className="text-2xl font-semibold">404 – Page Not Found</h1></div>;

const ProtectedRoute = () => {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <div className="flex h-screen items-center justify-center"><p>Loading…</p></div>;
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
};

const GuestRoute = () => {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  return !isAuthenticated ? <Outlet /> : <Navigate to="/dashboard" replace />;
};

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<HomePage />} />
    <Route element={<GuestRoute />}>
      <Route path="/login"    element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
    </Route>
    <Route element={<ProtectedRoute />}>
      <Route path="/dashboard" element={<DashboardPage />} />
    </Route>
    <Route path="*" element={<NotFoundPage />} />
  </Routes>
);

export default AppRoutes;

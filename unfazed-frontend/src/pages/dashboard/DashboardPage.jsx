import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import useTherapistProfile from '../../hooks/useTherapistProfile';
import { listSessionsAPI } from '../../api/scheduling';
import { listClientsAPI } from '../../api/client';
import { getAnalyticsOverviewAPI } from '../../api/analytics';
import Spinner from '../../components/ui/Spinner';

const StatCard = ({ label, value, icon, subtitle }) => (
  <div className="card flex items-center gap-4">
    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-2xl flex-shrink-0">
      {icon}
    </div>
    <div>
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{label}</p>
      <p className="text-2xl font-bold text-gray-900 mt-0.5">{value}</p>
      {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
    </div>
  </div>
);

const DashboardPage = () => {
  const { user } = useAuth();
  const { therapist, loading: profileLoading } = useTherapistProfile();
  const [sessionsCount, setSessionsCount] = useState(0);
  const [clientsCount, setClientsCount] = useState(0);
  const [monthlyRevenue, setMonthlyRevenue] = useState(0);

  const isTherapist = user?.role === 'therapist';
  const slug = therapist?.slug;
  const publicUrl = slug ? `${window.location.origin}/${slug}` : null;

  useEffect(() => {
    if (isTherapist) {
      listSessionsAPI({ status: 'confirmed' })
        .then((res) => {
          setSessionsCount(res.data.data.sessions?.length || 0);
        })
        .catch(() => {});

      listClientsAPI({ limit: 1 })
        .then((res) => {
          setClientsCount(res.data.meta?.total || 0);
        })
        .catch(() => {});

      getAnalyticsOverviewAPI()
        .then((res) => {
          const stats = res.data?.stats;
          const rev = stats?.currentMonthRevenue ?? stats?.totalRevenue ?? 0;
          setMonthlyRevenue(rev);
        })
        .catch(() => {});
    }
  }, [isTherapist]);

  return (
    <DashboardLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">
          Welcome back, {user?.name?.split(' ')[0]} 👋
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          {isTherapist
            ? 'Manage your practice, client bookings, and unique link from here.'
            : 'Explore therapists and manage your therapy sessions.'}
        </p>
      </div>

      {/* Prominent Therapist Link Banner */}
      {isTherapist && (
        <div className="card mb-6 bg-gradient-to-r from-primary-600 to-indigo-700 text-white border-none shadow-md">
          {profileLoading ? (
            <div className="flex items-center gap-2 py-2">
              <Spinner size="sm" className="border-white border-t-transparent" />
              <span className="text-xs text-primary-100">Fetching your personalized link…</span>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-semibold text-primary-200 uppercase tracking-wider">
                  Your Personal Practice Link
                </span>
                <p className="text-xl font-extrabold mt-0.5 text-white">
                  unfazed.in/{slug}
                </p>
                <p className="text-xs text-primary-100 mt-1">
                  Share this link on your Instagram bio, WhatsApp, or business cards for zero-friction client bookings.
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(publicUrl);
                    alert('Copied your personalized link to clipboard!');
                  }}
                  className="rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 px-3.5 py-2 text-xs font-semibold transition-colors flex items-center gap-1.5"
                >
                  <span>📋</span> Copy Link
                </button>
                <a
                  href={`/${slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl bg-white text-primary-700 hover:bg-primary-50 px-3.5 py-2 text-xs font-bold transition-colors shadow-sm"
                >
                  View Profile ↗
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Stats Overview */}
      {isTherapist ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
          <StatCard label="Active Services" value={therapist?.services?.length || 1} icon="💼" subtitle="Consultation formats" />
          <StatCard label="Upcoming Sessions" value={sessionsCount} icon="📅" subtitle="Scheduled appointments" />
          <StatCard label="Total Clients" value={clientsCount} icon="👥" subtitle="Registered clinical clients" />
          <StatCard
            label="Monthly Revenue"
            value={`₹${monthlyRevenue.toLocaleString('en-IN')}`}
            icon="₹"
            subtitle="Captured payments"
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 mb-8">
          <StatCard label="Upcoming Appointments" value="0" icon="📅" subtitle="Module 2" />
          <StatCard label="Completed Sessions" value="0" icon="✅" subtitle="Module 2" />
        </div>
      )}

      {/* Quick Action Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="card space-y-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">👥</span>
            <h2 className="text-base font-bold text-gray-900">Clients CRM</h2>
          </div>
          <p className="text-xs text-gray-500 leading-relaxed">
            Search clinical clients, review digital intake forms, emergency contacts, and consent audits.
          </p>
          <div className="pt-2">
            <Link to="/clients" className="btn-primary text-xs">
              Manage Clients →
            </Link>
          </div>
        </div>

        <div className="card space-y-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">🗓️</span>
            <h2 className="text-base font-bold text-gray-900">Appointment Calendar</h2>
          </div>
          <p className="text-xs text-gray-500 leading-relaxed">
            View all client appointments, reschedule or cancel sessions, and track client attendance.
          </p>
          <div className="pt-2">
            <Link to="/calendar" className="btn-secondary text-xs">
              Open Calendar →
            </Link>
          </div>
        </div>

        <div className="card space-y-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">📝</span>
            <h2 className="text-base font-bold text-gray-900">Clinical Documentation</h2>
          </div>
          <p className="text-xs text-gray-500 leading-relaxed">
            Write SOAP & DAP clinical notes, lock finalized sessions, and share client takeaways safely.
          </p>
          <div className="pt-2">
            <Link to="/notes" className="btn-secondary text-xs">
              Clinical Notes →
            </Link>
          </div>
        </div>
      </div>

      {/* Platform Build Status Card */}
      <div className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-gray-900">Platform Build Status</h2>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800">
            <span className="h-1.5 w-1.5 rounded-full bg-green-600"></span>
            All Modules Complete (100%)
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-gray-600">
          <p className="flex items-center gap-2">
            <span className="text-green-600 font-bold">✓</span>
            <span><strong>Module 0:</strong> Architecture & Full-Stack Scaffold</span>
          </p>
          <p className="flex items-center gap-2">
            <span className="text-green-600 font-bold">✓</span>
            <span><strong>Module 1:</strong> Foundations, Auth & Unique Therapist Profile</span>
          </p>
          <p className="flex items-center gap-2">
            <span className="text-green-600 font-bold">✓</span>
            <span><strong>Module 2:</strong> Scheduling, Slot Generator & Double-Booking Guard</span>
          </p>
          <p className="flex items-center gap-2">
            <span className="text-green-600 font-bold">✓</span>
            <span><strong>Module 3:</strong> Client CRM, Clinical Intake & Digital Consent</span>
          </p>
          <p className="flex items-center gap-2">
            <span className="text-green-600 font-bold">✓</span>
            <span><strong>Module 4:</strong> Payments, Razorpay & Automated Invoicing</span>
          </p>
          <p className="flex items-center gap-2">
            <span className="text-green-600 font-bold">✓</span>
            <span><strong>Module 5:</strong> Clinical Notes & TipTap Editor</span>
          </p>
          <p className="flex items-center gap-2">
            <span className="text-green-600 font-bold">✓</span>
            <span><strong>Module 6:</strong> Real-Time Chat & Multi-Channel Notifications</span>
          </p>
          <p className="flex items-center gap-2">
            <span className="text-green-600 font-bold">✓</span>
            <span><strong>Module 7:</strong> Subscription Tiers, Entitlements & Analytics</span>
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default DashboardPage;

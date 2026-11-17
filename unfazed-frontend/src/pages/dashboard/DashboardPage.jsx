import React from 'react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { useAuth } from '../../context/AuthContext';

const StatCard = ({ label, value, icon }) => (
  <div className="card flex items-center gap-4">
    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-2xl">
      {icon}
    </div>
    <div>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
    </div>
  </div>
);

const DashboardPage = () => {
  const { user } = useAuth();

  return (
    <DashboardLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">
          Welcome back, {user?.name?.split(' ')[0]} 👋
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          {user?.role === 'therapist'
            ? 'Manage your practice from your personalised dashboard.'
            : 'Find and connect with therapists who can help you.'}
        </p>
      </div>

      {user?.role === 'therapist' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total Clients" value="—" icon="👥" />
          <StatCard label="Appointments Today" value="—" icon="📅" />
          <StatCard label="Revenue This Month" value="—" icon="₹" />
          <StatCard label="Pending Payments" value="—" icon="⏳" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard label="Upcoming Sessions" value="—" icon="📅" />
          <StatCard label="Total Sessions" value="—" icon="✅" />
        </div>
      )}

      <div className="mt-8 card">
        <h2 className="text-lg font-semibold text-gray-900 mb-2">Module roadmap</h2>
        <ul className="space-y-2 text-sm text-gray-600">
          <li>✅ Module 0 – Setup & scaffold</li>
          <li>✅ Module 1 – Auth & Profile</li>
          <li>⬜ Module 2 – Scheduling & Appointments</li>
          <li>⬜ Module 3 – Client CRM</li>
          <li>⬜ Module 4 – Payments (Razorpay)</li>
          <li>⬜ Module 5 – Clinical Notes (TipTap)</li>
          <li>⬜ Module 6 – Real-time Chat (Socket.io)</li>
          <li>⬜ Module 7 – Subscriptions & Analytics</li>
        </ul>
      </div>
    </DashboardLayout>
  );
};

export default DashboardPage;

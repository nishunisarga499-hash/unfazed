import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import clsx from 'clsx';

const therapistNav = [
  { label: 'Dashboard', href: '/dashboard', icon: '📊' },
  { label: 'My Profile', href: '/profile/edit', icon: '👤' },
  // future modules will add: Appointments, Clients, Payments, Notes, Chat
];

const clientNav = [
  { label: 'Dashboard', href: '/dashboard', icon: '📊' },
  { label: 'Find Therapist', href: '/therapists', icon: '🔍' },
];

const DashboardLayout = ({ children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const nav = user?.role === 'therapist' ? therapistNav : clientNav;

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="hidden w-64 flex-shrink-0 border-r border-gray-200 bg-white md:flex md:flex-col">
        <div className="flex items-center gap-2 border-b border-gray-200 px-6 py-4">
          <span className="text-xl">🧠</span>
          <span className="font-bold text-primary-600">Unfazed</span>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {nav.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              className={clsx(
                'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                location.pathname === item.href
                  ? 'bg-primary-50 text-primary-700'
                  : 'text-gray-600 hover:bg-gray-100'
              )}
            >
              <span>{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-gray-200 p-4">
          <p className="text-xs font-medium text-gray-500">{user?.name}</p>
          <p className="text-xs text-gray-400 capitalize">{user?.role}</p>
          <button
            onClick={() => { logout(); navigate('/login'); }}
            className="mt-2 text-xs text-red-500 hover:text-red-700"
          >
            Logout
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto p-6">
        {children}
      </main>
    </div>
  );
};

export default DashboardLayout;

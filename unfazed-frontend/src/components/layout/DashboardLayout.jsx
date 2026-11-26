import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import NotificationBell from '../notifications/NotificationBell';
import clsx from 'clsx';

const therapistNav = [
  { label: 'Dashboard', href: '/dashboard', icon: '📊' },
  { label: 'Messages', href: '/chat', icon: '💬' },
  { label: 'Clients', href: '/clients', icon: '👥' },
  { label: 'Clinical Notes', href: '/notes', icon: '📝' },
  { label: 'Calendar', href: '/calendar', icon: '🗓️' },
  { label: 'Availability', href: '/availability', icon: '⏰' },
  { label: 'Payments', href: '/payments', icon: '💳' },
  { label: 'Analytics', href: '/analytics', icon: '📈' },
  { label: 'Subscription', href: '/subscription', icon: '⭐' },
  { label: 'Profile & Link', href: '/profile', icon: '👤' },
];

const clientNav = [
  { label: 'Dashboard', href: '/dashboard', icon: '📊' },
  { label: 'Messages', href: '/chat', icon: '💬' },
  { label: 'Shared Notes', href: '/my-notes', icon: '📝' },
  { label: 'Find Therapist', href: '/therapists', icon: '🔍' },
];

const DashboardLayout = ({ children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const nav = user?.role === 'therapist' ? therapistNav : clientNav;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-gray-50 flex-col md:flex-row">
      {/* Top Mobile Bar */}
      <header className="flex md:hidden items-center justify-between border-b border-gray-200 bg-white px-4 py-3">
        <Link to="/dashboard" className="flex items-center gap-2">
          <span className="text-xl">🧠</span>
          <span className="font-bold text-primary-600">Unfazed</span>
        </Link>
        <div className="flex items-center gap-2">
          <NotificationBell />
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
            aria-label="Toggle menu"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d={mobileOpen ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'}
              />
            </svg>
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-b border-gray-200 bg-white px-4 py-3 space-y-2">
          {nav.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              onClick={() => setMobileOpen(false)}
              className={clsx(
                'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium',
                location.pathname === item.href
                  ? 'bg-primary-50 text-primary-700'
                  : 'text-gray-600 hover:bg-gray-100'
              )}
            >
              <span>{item.icon}</span>
              {item.label}
            </Link>
          ))}
          <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-700">{user?.name}</p>
              <p className="text-xs text-gray-400 capitalize">{user?.role}</p>
            </div>
            <button
              onClick={handleLogout}
              className="text-xs text-red-500 hover:text-red-700 font-medium"
            >
              Logout
            </button>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden w-64 flex-shrink-0 border-r border-gray-200 bg-white md:flex md:flex-col">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <span className="text-xl">🧠</span>
            <span className="font-bold text-primary-600 text-lg">Unfazed</span>
          </div>
          <NotificationBell />
        </div>

        <nav className="flex-1 space-y-1.5 px-3 py-4">
          {nav.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              className={clsx(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                location.pathname === item.href ||
                (item.href === '/profile' && location.pathname.startsWith('/profile')) ||
                (item.href === '/clients' && location.pathname.startsWith('/clients'))
                  ? 'bg-primary-50 text-primary-700 font-semibold'
                  : 'text-gray-600 hover:bg-gray-100'
              )}
            >
              <span>{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>

        {/* User Card at bottom of sidebar */}
        <div className="border-t border-gray-200 p-4 bg-gray-50/50">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-sm">
              {user?.name?.[0] || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-gray-900 truncate">{user?.name}</p>
              <p className="text-xs text-gray-400 capitalize truncate">{user?.role}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="mt-3 w-full rounded-lg border border-gray-200 bg-white py-1.5 text-xs font-medium text-gray-600 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        {children}
      </main>
    </div>
  );
};

export default DashboardLayout;

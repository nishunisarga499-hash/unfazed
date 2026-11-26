import React, { useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  getAnalyticsOverviewAPI,
  getRevenueTrendAPI,
  getSessionsBreakdownAPI,
  seedAnalyticsDemoAPI,
} from '../../api/analytics';
import UpgradePrompt from '../../components/subscriptions/UpgradePrompt';

const STATUS_COLORS = {
  completed: '#10B981', // green
  confirmed: '#3B82F6', // blue
  pending: '#F59E0B',   // amber
  cancelled: '#EF4444', // red
  'no-show': '#8B5CF6', // purple
};

const AnalyticsPage = () => {
  const [overview, setOverview] = useState(null);
  const [revenueTrend, setRevenueTrend] = useState([]);
  const [sessionsBreakdown, setSessionsBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState('');
  const [trendRestricted, setTrendRestricted] = useState(false);
  const [seedNotice, setSeedNotice] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      setTrendRestricted(false);

      const overviewRes = await getAnalyticsOverviewAPI();
      setOverview(overviewRes.data);

      // Check if user has advanced analytics entitlement
      const hasAdvancedAnalytics =
        overviewRes.data?.entitlements?.tierConfig?.analyticsAccessLevel === 'advanced';

      if (hasAdvancedAnalytics) {
        try {
          const [trendRes, breakdownRes] = await Promise.all([
            getRevenueTrendAPI(),
            getSessionsBreakdownAPI(),
          ]);
          setRevenueTrend(trendRes.data?.trend || []);
          setSessionsBreakdown(breakdownRes.data?.breakdown || []);
        } catch (err) {
          if (err.response?.status === 403) {
            setTrendRestricted(true);
          }
        }
      } else {
        setTrendRestricted(true);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load analytics overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSeedDemo = async () => {
    try {
      setSeeding(true);
      setError('');
      setSeedNotice('');
      const res = await seedAnalyticsDemoAPI();
      setSeedNotice(res.message || 'Demo analytics data seeded successfully!');
      await loadData();
    } catch (err) {
      const errorMsg =
        err.response?.data?.errors?.length
          ? `${err.response.data.message}: ${err.response.data.errors.join(', ')}`
          : err.response?.data?.message || 'Failed to seed demo data';
      setError(errorMsg);
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  const metrics = overview?.metrics || {};
  const tierConfig = overview?.entitlements?.tierConfig || {};
  const activeLimit = tierConfig.activeClientLimit || 3;
  const isUnlimitedClients = activeLimit >= 99999;
  const clientUsagePercent = isUnlimitedClients
    ? 0
    : Math.min(100, Math.round(((metrics.activeClients || 0) / activeLimit) * 100));

  const pieData = (sessionsBreakdown || []).map((item) => ({
    name: item.status.charAt(0).toUpperCase() + item.status.slice(1),
    value: item.count,
    color: STATUS_COLORS[item.status] || '#9CA3AF',
  }));

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Practice Analytics & Intelligence</h1>
          <p className="text-sm text-gray-500 mt-1">
            Track revenue trends, appointment completion, and client retention computed in real-time.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleSeedDemo}
            disabled={seeding}
            className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-lg border border-indigo-200 transition flex items-center gap-1.5 shadow-sm disabled:opacity-50"
            title="Populates realistic multi-month sessions & captured payments in DB to demonstrate live aggregation"
          >
            <span>{seeding ? '🌱 Seeding...' : '🌱 Seed Realistic Data'}</span>
          </button>
        </div>
      </div>

      {seedNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs p-3 rounded-xl flex items-center justify-between">
          <span>✓ {seedNotice}</span>
          <button onClick={() => setSeedNotice('')} className="font-bold ml-2">✕</button>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 text-xs p-3 rounded-xl flex items-center justify-between">
          <span>⚠️ {error}</span>
          <button onClick={() => setError('')} className="font-bold ml-2">✕</button>
        </div>
      )}

      {/* Top Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Total Revenue */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Total Revenue
            </span>
            <span className="p-2 bg-emerald-50 text-emerald-600 rounded-xl text-lg">💰</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-gray-900">
              ₹{(metrics.totalRevenue || 0).toLocaleString('en-IN')}
            </div>
            <p className="text-xs text-gray-400 mt-1">
              ₹{(metrics.currentMonthRevenue || 0).toLocaleString('en-IN')} this month
            </p>
          </div>
        </div>

        {/* Card 2: Active Clients with Tier Limit */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Active Clients
            </span>
            <span className="p-2 bg-indigo-50 text-indigo-600 rounded-xl text-lg">👥</span>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-extrabold text-gray-900">
                {metrics.activeClients || 0}
              </span>
              <span className="text-xs text-gray-400">
                / {isUnlimitedClients ? '∞ Unlimited' : `${activeLimit} limit`}
              </span>
            </div>
            {!isUnlimitedClients && (
              <div className="w-full bg-gray-100 rounded-full h-1.5 mt-2.5 overflow-hidden">
                <div
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    clientUsagePercent >= 90 ? 'bg-amber-500' : 'bg-indigo-600'
                  }`}
                  style={{ width: `${clientUsagePercent}%` }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Card 3: Completed Sessions */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Completed Sessions
            </span>
            <span className="p-2 bg-blue-50 text-blue-600 rounded-xl text-lg">🗓️</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-gray-900">
              {metrics.completedSessions || 0}
            </div>
            <p className="text-xs text-gray-400 mt-1">
              {metrics.totalSessions || 0} total scheduled
            </p>
          </div>
        </div>

        {/* Card 4: No-Show Rate */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              No-Show Rate
            </span>
            <span className="p-2 bg-purple-50 text-purple-600 rounded-xl text-lg">📊</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-gray-900">
              {metrics.noShowRate || 0}%
            </div>
            <p className="text-xs text-gray-400 mt-1">
              Industry benchmark is ~15–20%
            </p>
          </div>
        </div>
      </div>

      {/* Main Charts Area */}
      {trendRestricted ? (
        <div className="space-y-6">
          <UpgradePrompt
            title="Unlock Advanced Revenue Trends & Detailed Attendance Analytics"
            message="Your current Free tier includes basic overview metrics. Upgrade to the Professional Practice or Growth tier to visualize month-by-month revenue graphs, no-show rate analytics, and full financial pipelines."
            suggestedTier="pro"
            variant="card"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Revenue Trend Area Chart */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-base font-bold text-gray-900">Monthly Revenue Trend</h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Real-time aggregation from captured payments
                </p>
              </div>
              <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-100">
                INR (₹)
              </span>
            </div>

            {revenueTrend.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-gray-400 text-xs">
                <span>No revenue data available yet.</span>
                <button
                  onClick={handleSeedDemo}
                  className="mt-2 text-indigo-600 font-medium hover:underline"
                >
                  Click "Seed Realistic Data" above to view charts
                </button>
              </div>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenueTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#6B7280' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#6B7280' }}
                      tickFormatter={(val) => `₹${val / 1000}k`}
                    />
                    <Tooltip
                      formatter={(val) => [`₹${val.toLocaleString('en-IN')}`, 'Revenue']}
                      labelFormatter={(label) => `Month: ${label}`}
                      contentStyle={{ borderRadius: '12px', border: '1px solid #E5E7EB', fontSize: '12px' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#4F46E5"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#colorRevenue)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Session Attendance Breakdown */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
            <div className="mb-4">
              <h3 className="text-base font-bold text-gray-900">Attendance Breakdown</h3>
              <p className="text-xs text-gray-400 mt-0.5">
                Session completion vs no-shows & cancellations
              </p>
            </div>

            {pieData.length === 0 ? (
              <div className="flex items-center justify-center h-64 text-gray-400 text-xs">
                No session records to show.
              </div>
            ) : (
              <div>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ borderRadius: '10px', fontSize: '11px' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-2 mt-2 pt-2 border-t border-gray-100">
                  {pieData.map((entry) => (
                    <div key={entry.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: entry.color }}
                        />
                        <span className="text-gray-600">{entry.name}</span>
                      </div>
                      <span className="font-semibold text-gray-900">{entry.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalyticsPage;

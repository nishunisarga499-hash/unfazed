import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { listClientsAPI, resendIntakeLinkAPI } from '../../api/client';
import { getCurrentSubscriptionAPI } from '../../api/subscription';
import UpgradePrompt from '../../components/subscriptions/UpgradePrompt';
import Spinner from '../../components/ui/Spinner';
import Alert from '../../components/ui/Alert';
import { format } from 'date-fns';
import clsx from 'clsx';

const ClientsPage = () => {
  const [clients, setClients] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters & Search
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [intakeStatus, setIntakeStatus] = useState('all');
  const [sortBy, setSortBy] = useState('createdAt');
  const [order, setOrder] = useState('desc');
  const [page, setPage] = useState(1);

  // Link copy feedback state
  const [copiedClientId, setCopiedClientId] = useState(null);
  const [subData, setSubData] = useState(null);

  const fetchClients = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listClientsAPI({
        search,
        status,
        intakeStatus,
        sortBy,
        order,
        page,
        limit: 10,
      });
      setClients(res.data.data.clients || []);
      setMeta(res.data.meta || { total: 0, page: 1, limit: 10, totalPages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load clients list.');
    } finally {
      setLoading(false);
    }
  }, [search, status, intakeStatus, sortBy, order, page]);

  useEffect(() => {
    fetchClients();
    getCurrentSubscriptionAPI()
      .then((res) => setSubData(res.data))
      .catch(() => {});
  }, [fetchClients]);

  const handleCopyIntakeLink = async (client) => {
    try {
      let token = client.intakeToken;
      if (!token) {
        const res = await resendIntakeLinkAPI(client._id);
        token = res.data.data.intakeToken;
      }
      const intakeUrl = `${window.location.origin}/intake/${token}`;
      await navigator.clipboard.writeText(intakeUrl);
      setCopiedClientId(client._id);
      setTimeout(() => setCopiedClientId(null), 3000);
    } catch {
      alert('Could not copy intake link.');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Clients CRM</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Manage client clinical profiles, intake records, session histories, and consent.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs bg-primary-50 text-primary-700 px-3 py-1.5 rounded-xl font-bold border border-primary-200">
              👥 {meta.total} {subData?.tierConfig?.activeClientLimit ? `/ ${subData.tierConfig.activeClientLimit >= 99999 ? '∞' : subData.tierConfig.activeClientLimit}` : ''} Active Clients
            </span>
            <Link
              to="/subscription"
              className="text-xs bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-3 py-1.5 rounded-xl font-bold hover:shadow transition"
            >
              ⭐ {subData?.subscription?.tier ? subData.subscription.tier.toUpperCase() : 'PLAN'}
            </Link>
          </div>
        </div>

        {/* Upgrade Banner if client limit is reached or near */}
        {subData?.tierConfig &&
          subData.tierConfig.activeClientLimit < 99999 &&
          meta.total >= subData.tierConfig.activeClientLimit && (
            <UpgradePrompt
              variant="banner"
              title="Active Client Limit Reached"
              message={`You have reached your limit of ${subData.tierConfig.activeClientLimit} active clients on the ${subData.tierConfig.name} plan. Upgrade to expand your practice capacity.`}
              suggestedTier="pro"
            />
          )}

        {/* Search, Filter & Sort Controls */}
        <div className="card space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* Search */}
            <div className="lg:col-span-2 relative">
              <input
                type="text"
                placeholder="Search by name, email, or phone..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="input-field text-xs pl-8"
              />
              <span className="absolute left-2.5 top-2.5 text-xs text-gray-400">🔍</span>
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-2.5 text-xs text-gray-400 hover:text-gray-600"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Status Filter */}
            <div>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="input-field text-xs"
              >
                <option value="all">All Client Statuses</option>
                <option value="active">Active Clients</option>
                <option value="inactive">Inactive</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            {/* Intake Filter */}
            <div>
              <select
                value={intakeStatus}
                onChange={(e) => {
                  setIntakeStatus(e.target.value);
                  setPage(1);
                }}
                className="input-field text-xs"
              >
                <option value="all">All Intake Statuses</option>
                <option value="completed">Intake Completed</option>
                <option value="pending">Intake Pending</option>
              </select>
            </div>

            {/* Sort Options */}
            <div>
              <select
                value={`${sortBy}-${order}`}
                onChange={(e) => {
                  const [newSort, newOrder] = e.target.value.split('-');
                  setSortBy(newSort);
                  setOrder(newOrder);
                }}
                className="input-field text-xs"
              >
                <option value="createdAt-desc">Newest Added</option>
                <option value="createdAt-asc">Oldest Added</option>
                <option value="name-asc">Name (A-Z)</option>
                <option value="totalSessions-desc">Most Sessions</option>
                <option value="lastSessionDate-desc">Recent Session</option>
              </select>
            </div>
          </div>
        </div>

        {error && <Alert type="error" message={error} />}

        {/* Clients Table */}
        <div className="card p-0 overflow-hidden border border-gray-200">
          {loading ? (
            <div className="py-20 text-center">
              <Spinner size="lg" className="mx-auto mb-2" />
              <p className="text-xs text-gray-500">Loading client records…</p>
            </div>
          ) : clients.length === 0 ? (
            <div className="py-16 text-center">
              <span className="text-4xl block mb-2">👥</span>
              <h3 className="text-sm font-bold text-gray-800">No Clients Found</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1">
                {search || status !== 'all' || intakeStatus !== 'all'
                  ? 'No clients match your filter criteria. Try clearing filters.'
                  : 'Clients will appear here automatically as they book consultations through your public link.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50/70 border-b border-gray-200 text-gray-500 uppercase font-semibold text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Client</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Intake & Consent</th>
                    <th className="py-3 px-4 text-center">Sessions</th>
                    <th className="py-3 px-4">Last Session</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {clients.map((client) => {
                    const isIntakeDone = client.intakeStatus === 'completed';
                    return (
                      <tr key={client._id} className="hover:bg-gray-50/80 transition-colors">
                        {/* Name & Avatar */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-xs flex-shrink-0">
                              {client.name?.[0] || 'C'}
                            </div>
                            <div>
                              <Link
                                to={`/clients/${client._id}`}
                                className="font-bold text-gray-900 hover:text-primary-600 transition-colors block text-sm"
                              >
                                {client.name}
                              </Link>
                              {client.intakeForm?.personal?.gender && (
                                <span className="text-[10px] text-gray-400 capitalize">
                                  {client.intakeForm.personal.gender}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Contact */}
                        <td className="py-3 px-4 text-gray-600">
                          <p className="font-medium text-gray-900">{client.email}</p>
                          <p className="text-[11px] text-gray-400">{client.phone}</p>
                        </td>

                        {/* Status */}
                        <td className="py-3 px-4">
                          <span
                            className={clsx(
                              'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider',
                              client.status === 'active' && 'bg-emerald-50 text-emerald-700 border border-emerald-200',
                              client.status === 'inactive' && 'bg-gray-100 text-gray-600',
                              client.status === 'archived' && 'bg-rose-50 text-rose-700 border border-rose-200'
                            )}
                          >
                            {client.status}
                          </span>
                        </td>

                        {/* Intake & Consent Status */}
                        <td className="py-3 px-4">
                          {isIntakeDone ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span>✓</span> Completed
                            </span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                <span>⏳</span> Pending
                              </span>
                              <button
                                onClick={() => handleCopyIntakeLink(client)}
                                className="text-[11px] text-primary-600 hover:text-primary-800 font-semibold underline"
                              >
                                {copiedClientId === client._id ? 'Copied! ✓' : 'Copy Link'}
                              </button>
                            </div>
                          )}
                        </td>

                        {/* Total Sessions */}
                        <td className="py-3 px-4 text-center font-bold text-gray-700">
                          {client.totalSessions || 0}
                        </td>

                        {/* Last Session */}
                        <td className="py-3 px-4 text-gray-500 text-[11px]">
                          {client.lastSessionDate
                            ? format(new Date(client.lastSessionDate), 'MMM d, yyyy')
                            : 'No sessions yet'}
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              to={`/chat?clientId=${client._id}`}
                              className="btn-secondary text-[11px] py-1 px-2.5 inline-flex items-center gap-1 border-primary-200 text-primary-700 hover:bg-primary-50"
                              title="Start conversation with client"
                            >
                              <span>💬</span>
                              <span>Chat</span>
                            </Link>
                            <Link
                              to={`/clients/${client._id}`}
                              className="btn-secondary text-[11px] py-1 px-2.5 inline-flex items-center gap-1"
                            >
                              <span>Profile</span>
                              <span>→</span>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Bar */}
          {meta.totalPages > 1 && (
            <div className="flex items-center justify-between p-4 border-t border-gray-100 text-xs text-gray-600 bg-gray-50/50">
              <p>
                Showing Page <span className="font-bold">{meta.page}</span> of{' '}
                <span className="font-bold">{meta.totalPages}</span> ({meta.total} clients)
              </p>
              <div className="flex items-center gap-2">
                <button
                  disabled={meta.page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="btn-secondary text-xs disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="btn-secondary text-xs disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default ClientsPage;

import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Spinner from '../../components/ui/Spinner';
import Alert from '../../components/ui/Alert';
import { paymentAPI } from '../../api';
import clsx from 'clsx';
import { format } from 'date-fns';

const PaymentsPage = () => {
  const [activeTab, setActiveTab] = useState('transactions'); // 'transactions' | 'packages'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Transactions & Stats
  const [payments, setPayments] = useState([]);
  const [stats, setStats] = useState({ totalRevenue: 0, capturedCount: 0, totalCount: 0 });

  // Packages
  const [packages, setPackages] = useState([]);
  const [pkgLoading, setPkgLoading] = useState(false);
  const [showPkgModal, setShowPkgModal] = useState(false);
  const [pkgForm, setPkgForm] = useState({
    name: '',
    sessionCount: 6,
    price: 6999,
    validityDays: 180,
    discountPercentage: 15,
    description: 'Bundle of 6 therapy sessions with dedicated care plan.',
  });
  const [savingPkg, setSavingPkg] = useState(false);

  // Load Payments History & Stats
  const fetchPayments = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await paymentAPI.paymentAPI.getHistory();
      setPayments(res.data.data.payments || []);
      setStats(res.data.data.stats || { totalRevenue: 0, capturedCount: 0, totalCount: 0 });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch payment history');
    } finally {
      setLoading(false);
    }
  };

  // Load Packages
  const fetchPackages = async () => {
    setPkgLoading(true);
    try {
      const res = await paymentAPI.paymentAPI.getPackages();
      setPackages(res.data.data.packages || []);
    } catch {
      // Ignore or set empty
      setPackages([]);
    } finally {
      setPkgLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
    fetchPackages();
  }, []);

  const handleCreatePackage = async (e) => {
    e.preventDefault();
    setSavingPkg(true);
    setError('');
    try {
      await paymentAPI.paymentAPI.createPackage(pkgForm);
      setSuccessMsg('Package created successfully!');
      setShowPkgModal(false);
      fetchPackages();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create package');
    } finally {
      setSavingPkg(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header & Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
              <span>💳</span> Payments & Revenue Management
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Track client transactions, automated GST-ready invoices, and multi-session therapy packages.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                fetchPayments();
                fetchPackages();
              }}
              className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
            >
              <span>🔄</span> Refresh
            </button>
            <button
              onClick={() => setShowPkgModal(true)}
              className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-sm"
            >
              <span>+</span> Create Session Package
            </button>
          </div>
        </div>

        {error && <Alert type="error" message={error} onClose={() => setError('')} />}
        {successMsg && <Alert type="success" message={successMsg} onClose={() => setSuccessMsg('')} />}

        {/* Financial KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card p-5 bg-gradient-to-br from-indigo-50/70 to-white border border-indigo-100 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-700 uppercase tracking-wider">
                Total Revenue
              </span>
              <span className="text-xl">💰</span>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-indigo-950 mt-2">
              ₹{stats.totalRevenue.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">From verified & captured payments</p>
          </div>

          <div className="card p-5 bg-gradient-to-br from-emerald-50/70 to-white border border-emerald-100 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
                Paid Transactions
              </span>
              <span className="text-xl">✅</span>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-emerald-950 mt-2">
              {stats.capturedCount}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Total completed billing records</p>
          </div>

          <div className="card p-5 bg-gradient-to-br from-blue-50/70 to-white border border-blue-100 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-blue-700 uppercase tracking-wider">
                Active Packages
              </span>
              <span className="text-xl">📦</span>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-blue-950 mt-2">
              {packages.length}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Configured 3, 6 & 12 session bundles</p>
          </div>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex border-b border-gray-200 gap-4">
          <button
            onClick={() => setActiveTab('transactions')}
            className={clsx(
              'pb-2.5 text-xs font-bold transition-colors border-b-2 -mb-px flex items-center gap-1.5',
              activeTab === 'transactions'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            )}
          >
            <span>📜</span> All Transactions ({payments.length})
          </button>
          <button
            onClick={() => setActiveTab('packages')}
            className={clsx(
              'pb-2.5 text-xs font-bold transition-colors border-b-2 -mb-px flex items-center gap-1.5',
              activeTab === 'packages'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            )}
          >
            <span>📦</span> Session Packages ({packages.length})
          </button>
        </div>

        {/* TAB 1: TRANSACTIONS TABLE */}
        {activeTab === 'transactions' && (
          <div className="card p-0 overflow-hidden shadow-xs border border-gray-200">
            {loading ? (
              <div className="p-12 text-center">
                <Spinner size="md" />
                <p className="text-xs text-gray-400 mt-2">Loading transactions...</p>
              </div>
            ) : payments.length === 0 ? (
              <div className="p-12 text-center">
                <span className="text-4xl block mb-2">💳</span>
                <h3 className="text-base font-bold text-gray-900">No payment records yet</h3>
                <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1">
                  Payments received from online session bookings or package purchases will appear here with downloadable PDF invoices.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Client</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Invoice #</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {payments.map((p) => {
                      const clientName = p.client?.name || p.metadata?.clientName || 'Client';
                      const clientEmail = p.client?.email || p.metadata?.clientEmail || '';
                      return (
                        <tr key={p._id} className="hover:bg-gray-50/60 transition-colors">
                          <td className="py-3.5 px-4 font-medium text-gray-600">
                            {format(new Date(p.createdAt), 'MMM d, yyyy h:mm a')}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-gray-900">{clientName}</p>
                            {clientEmail && (
                              <p className="text-[11px] text-gray-400 font-mono">{clientEmail}</p>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="inline-flex items-center gap-1 font-medium text-gray-700 capitalize">
                              {p.paymentType === 'session_fee' && '🩺 Single Session'}
                              {p.paymentType === 'package_purchase' && '📦 Package Buy'}
                              {p.paymentType === 'package_redemption' && '🎟️ Package Credit'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-extrabold text-gray-900 text-sm">
                              {p.amount === 0 ? '₹0 (Credit)' : `₹${p.amount.toLocaleString('en-IN')}`}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={clsx(
                                'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase',
                                p.status === 'captured' && 'bg-emerald-50 text-emerald-700 border border-emerald-200',
                                p.status === 'created' && 'bg-amber-50 text-amber-700 border border-amber-200',
                                p.status === 'failed' && 'bg-rose-50 text-rose-700 border border-rose-200'
                              )}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-gray-600">
                            {p.invoiceNumber || '—'}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {p.status === 'captured' ? (
                              <a
                                href={paymentAPI.paymentAPI.getInvoiceDownloadUrl(p._id)}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 hover:text-primary-800 bg-primary-50 px-2.5 py-1 rounded-md hover:bg-primary-100 transition-colors"
                              >
                                <span>📄</span> PDF
                              </a>
                            ) : (
                              <span className="text-gray-300 text-xs">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: PACKAGES CONFIGURATION */}
        {activeTab === 'packages' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <p className="text-xs text-gray-500">
                Offer multi-session bundles with upfront payment discounts. Available packages appear on your public profile for clients to purchase.
              </p>
              <button
                onClick={() => setShowPkgModal(true)}
                className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1"
              >
                <span>+</span> Add Package
              </button>
            </div>

            {pkgLoading ? (
              <div className="card p-12 text-center">
                <Spinner size="md" />
              </div>
            ) : packages.length === 0 ? (
              <div className="card p-12 text-center border-dashed border-2 border-gray-200">
                <span className="text-4xl block mb-2">📦</span>
                <h3 className="text-sm font-bold text-gray-900">No session packages created</h3>
                <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1 mb-4">
                  Create packages of 3, 6, or 12 sessions so your clients can purchase credits in advance.
                </p>
                <button
                  onClick={() => setShowPkgModal(true)}
                  className="btn-primary text-xs py-2 px-4"
                >
                  Create 6-Session Package
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {packages.map((pkg) => (
                  <div
                    key={pkg._id}
                    className="card p-5 border border-gray-200 hover:border-primary-300 hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-indigo-50 text-indigo-700">
                          {pkg.sessionCount} Sessions
                        </span>
                        {pkg.discountPercentage > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700">
                            {pkg.discountPercentage}% OFF
                          </span>
                        )}
                      </div>

                      <h3 className="text-base font-bold text-gray-900 mt-2.5">{pkg.name}</h3>
                      <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                        {pkg.description || `${pkg.sessionCount} therapy consultation credits.`}
                      </p>

                      <div className="mt-4 pt-3 border-t border-gray-100 flex items-baseline gap-2">
                        <span className="text-2xl font-extrabold text-gray-900">
                          ₹{pkg.price.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs text-gray-400">
                          (₹{Math.round(pkg.price / pkg.sessionCount)} / session)
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-gray-100 text-[11px] text-gray-500 flex justify-between items-center">
                      <span>⏳ Valid for {pkg.validityDays} days</span>
                      <span className="text-emerald-700 font-bold">✓ Active</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MODAL: CREATE PACKAGE */}
        {showPkgModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="card max-w-md w-full p-6 shadow-xl space-y-4">
              <div className="flex justify-between items-center border-b border-gray-100 pb-3">
                <h3 className="text-base font-bold text-gray-900 flex items-center gap-1.5">
                  <span>📦</span> Create Session Package
                </h3>
                <button
                  onClick={() => setShowPkgModal(false)}
                  className="text-gray-400 hover:text-gray-600 text-lg"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreatePackage} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Package Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 6-Session Wellness Journey"
                    value={pkgForm.name}
                    onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })}
                    className="input-field text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Session Count
                    </label>
                    <select
                      value={pkgForm.sessionCount}
                      onChange={(e) => {
                        const count = Number(e.target.value);
                        setPkgForm({
                          ...pkgForm,
                          sessionCount: count,
                          validityDays: count === 3 ? 90 : count === 6 ? 180 : 365,
                          price: count === 3 ? 3999 : count === 6 ? 7499 : 13999,
                        });
                      }}
                      className="input-field text-xs"
                    >
                      <option value={3}>3 Sessions</option>
                      <option value={6}>6 Sessions</option>
                      <option value={12}>12 Sessions</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Total Price (₹ INR)
                    </label>
                    <input
                      type="number"
                      required
                      min={100}
                      value={pkgForm.price}
                      onChange={(e) => setPkgForm({ ...pkgForm, price: Number(e.target.value) })}
                      className="input-field text-xs font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Validity (Days)
                    </label>
                    <input
                      type="number"
                      required
                      min={15}
                      value={pkgForm.validityDays}
                      onChange={(e) => setPkgForm({ ...pkgForm, validityDays: Number(e.target.value) })}
                      className="input-field text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Discount % (Optional)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={90}
                      value={pkgForm.discountPercentage}
                      onChange={(e) => setPkgForm({ ...pkgForm, discountPercentage: Number(e.target.value) })}
                      className="input-field text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={pkgForm.description}
                    onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })}
                    className="input-field text-xs"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowPkgModal(false)}
                    className="btn-secondary text-xs py-1.5 px-3"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingPkg}
                    className="btn-primary text-xs py-1.5 px-4 flex items-center gap-1"
                  >
                    {savingPkg && <Spinner size="sm" />}
                    <span>Save & Publish Package</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default PaymentsPage;

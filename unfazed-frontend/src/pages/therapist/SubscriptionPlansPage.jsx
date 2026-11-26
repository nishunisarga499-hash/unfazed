import React, { useState, useEffect } from 'react';
import { getPlansAPI, getCurrentSubscriptionAPI, upgradeSubscriptionAPI } from '../../api/subscription';

const SubscriptionPlansPage = () => {
  const [plans, setPlans] = useState([]);
  const [currentSub, setCurrentSub] = useState(null);
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [loading, setLoading] = useState(true);
  const [upgradingTier, setUpgradingTier] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const fetchData = async () => {
    try {
      setLoading(true);
      const [plansRes, currentRes] = await Promise.all([
        getPlansAPI(),
        getCurrentSubscriptionAPI(),
      ]);
      setPlans(plansRes.data?.tiers || []);
      setCurrentSub(currentRes.data || null);
    } catch (err) {
      setErrorMessage(err.response?.data?.message || 'Failed to load subscription plans');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleUpgrade = async (tierId) => {
    try {
      setUpgradingTier(tierId);
      setErrorMessage('');
      setSuccessMessage('');
      const res = await upgradeSubscriptionAPI(tierId, billingCycle);
      setSuccessMessage(res.message || `Successfully switched to ${tierId.toUpperCase()}!`);
      await fetchData();
    } catch (err) {
      setErrorMessage(err.response?.data?.message || 'Upgrade failed. Please try again.');
    } finally {
      setUpgradingTier(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  const currentTierId = currentSub?.subscription?.tier || 'free';

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <span className="inline-block px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-semibold rounded-full border border-indigo-100 uppercase tracking-wider">
          Practice Growth & Tiers
        </span>
        <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight sm:text-4xl">
          Simple, Transparent Plans for Your Practice
        </h1>
        <p className="text-base text-gray-500">
          Scale your therapeutic practice seamlessly. Upgrade anytime to unlock advanced clinical documentation, high client capacity, and revenue intelligence.
        </p>

        {/* Billing cycle toggle */}
        <div className="flex items-center justify-center gap-3 pt-2">
          <span className={`text-sm ${billingCycle === 'monthly' ? 'font-semibold text-gray-900' : 'text-gray-500'}`}>
            Monthly
          </span>
          <button
            type="button"
            onClick={() => setBillingCycle(b => b === 'monthly' ? 'yearly' : 'monthly')}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
              billingCycle === 'yearly' ? 'bg-indigo-600' : 'bg-gray-300'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${
                billingCycle === 'yearly' ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
          <span className={`text-sm ${billingCycle === 'yearly' ? 'font-semibold text-gray-900' : 'text-gray-500'}`}>
            Yearly <span className="text-emerald-600 font-bold text-xs bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">Save ~17%</span>
          </span>
        </div>
      </div>

      {/* Messages */}
      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl flex items-center justify-between text-sm shadow-sm animate-fade-in">
          <span>🎉 {successMessage}</span>
          <button onClick={() => setSuccessMessage('')} className="text-emerald-600 font-bold ml-2">✕</button>
        </div>
      )}

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-xl flex items-center justify-between text-sm shadow-sm">
          <span>⚠️ {errorMessage}</span>
          <button onClick={() => setErrorMessage('')} className="text-red-600 font-bold ml-2">✕</button>
        </div>
      )}

      {/* Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
        {plans.map((tier) => {
          const isCurrent = currentTierId === tier.tierId;
          const isPopular = tier.tierId === 'pro';
          const price = billingCycle === 'yearly' ? tier.priceYearly : tier.priceMonthly;
          const period = billingCycle === 'yearly' ? '/year' : '/month';

          return (
            <div
              key={tier.tierId}
              className={`relative flex flex-col justify-between rounded-2xl p-6 transition-all duration-200 ${
                isPopular
                  ? 'border-2 border-indigo-600 bg-white shadow-xl scale-[1.02] z-10'
                  : 'border border-gray-200 bg-white shadow-sm hover:shadow-md'
              }`}
            >
              {isPopular && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider shadow">
                  Most Popular
                </div>
              )}

              <div>
                <div className="flex justify-between items-center mb-2">
                  <h3 className="text-xl font-bold text-gray-900">{tier.name}</h3>
                  {isCurrent && (
                    <span className="px-2.5 py-1 bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-full border border-indigo-200">
                      Active Plan
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 min-h-[32px]">{tier.tagline}</p>

                <div className="mt-4 mb-6">
                  <div className="flex items-baseline">
                    <span className="text-4xl font-extrabold text-gray-900">
                      {price === 0 ? 'Free' : `₹${price.toLocaleString('en-IN')}`}
                    </span>
                    {price > 0 && <span className="text-sm text-gray-500 ml-1">{period}</span>}
                  </div>
                  <div className="text-xs text-indigo-600 font-medium mt-1">
                    {tier.activeClientLimit >= 99999
                      ? 'Unlimited active clients'
                      : `Up to ${tier.activeClientLimit} active clients`}
                  </div>
                </div>

                <div className="border-t border-gray-100 pt-4 space-y-3">
                  <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    Plan Highlights
                  </div>
                  <ul className="space-y-2 text-xs text-gray-600">
                    {tier.bulletPoints?.map((bp, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-emerald-500 font-bold">✓</span>
                        <span>{bp}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-6 mt-6 border-t border-gray-100">
                {isCurrent ? (
                  <button
                    disabled
                    className="w-full py-2.5 px-4 bg-gray-100 text-gray-400 text-sm font-semibold rounded-xl cursor-default"
                  >
                    Current Active Plan
                  </button>
                ) : (
                  <button
                    onClick={() => handleUpgrade(tier.tierId)}
                    disabled={upgradingTier !== null}
                    className={`w-full py-2.5 px-4 text-sm font-semibold rounded-xl shadow-sm transition ${
                      isPopular
                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow'
                        : 'bg-gray-900 hover:bg-gray-800 text-white'
                    } disabled:opacity-50`}
                  >
                    {upgradingTier === tier.tierId ? (
                      <span className="flex items-center justify-center gap-2">
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Upgrading...
                      </span>
                    ) : (
                      `Switch to ${tier.name}`
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Feature Entitlements Breakdown */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <h3 className="text-lg font-bold text-gray-900 mb-4">Features & Entitlements Comparison</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead>
              <tr className="border-b border-gray-200 text-gray-400 uppercase font-semibold">
                <th className="py-3 px-4">Feature</th>
                <th className="py-3 px-4">Starter Solo (Free)</th>
                <th className="py-3 px-4">Professional (Pro)</th>
                <th className="py-3 px-4">Growth & Clinic</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              <tr>
                <td className="py-3 px-4 font-medium text-gray-900">Active Client Capacity</td>
                <td className="py-3 px-4">3 clients max</td>
                <td className="py-3 px-4 font-semibold text-indigo-600">25 clients</td>
                <td className="py-3 px-4 font-semibold text-purple-600">Unlimited</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-gray-900">Clinical Documentation</td>
                <td className="py-3 px-4">General / Blank only</td>
                <td className="py-3 px-4 font-semibold text-indigo-600">General, SOAP & DAP</td>
                <td className="py-3 px-4 font-semibold text-purple-600">All Templates + Versioning</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-gray-900">Practice Analytics</td>
                <td className="py-3 px-4">Basic summary counts</td>
                <td className="py-3 px-4 font-semibold text-indigo-600">Monthly Revenue Trend & No-Show Rate</td>
                <td className="py-3 px-4 font-semibold text-purple-600">Full Practice Intelligence</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-gray-900">Multi-Session Packages</td>
                <td className="py-3 px-4">✕ Single sessions only</td>
                <td className="py-3 px-4 font-semibold text-emerald-600">✓ Bundles of 3, 6, 12</td>
                <td className="py-3 px-4 font-semibold text-emerald-600">✓ Custom packages</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-gray-900">24h Reminders & Chat</td>
                <td className="py-3 px-4">Included</td>
                <td className="py-3 px-4">Included</td>
                <td className="py-3 px-4">Included + Priority WhatsApp</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default SubscriptionPlansPage;

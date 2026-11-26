import React from 'react';
import { useNavigate } from 'react-router-dom';

const UpgradePrompt = ({
  title = 'Plan Upgrade Required',
  message = 'This feature is not available on your current subscription plan.',
  limit = null,
  currentUsage = null,
  suggestedTier = 'pro',
  onUpgradeClick,
  variant = 'card', // 'card', 'banner', 'compact'
}) => {
  const navigate = useNavigate();

  const handleAction = () => {
    if (onUpgradeClick) {
      onUpgradeClick(suggestedTier);
    } else {
      navigate('/subscription');
    }
  };

  const tierLabels = {
    free: 'Starter Solo (Free)',
    pro: 'Professional Practice (Pro)',
    premium: 'Growth & Clinic (Premium)',
  };

  const targetTierName = tierLabels[suggestedTier] || 'Professional Practice';

  if (variant === 'banner') {
    return (
      <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="text-2xl">⭐</span>
          <div>
            <h4 className="font-semibold text-amber-900 text-sm">{title}</h4>
            <p className="text-xs text-amber-800 mt-0.5">{message}</p>
          </div>
        </div>
        <button
          onClick={handleAction}
          className="whitespace-nowrap px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-xs font-semibold rounded-lg shadow-sm transition"
        >
          Upgrade to {suggestedTier.toUpperCase()} →
        </button>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs px-3 py-2 rounded-lg flex items-center justify-between">
        <span>⚠️ {message}</span>
        <button
          onClick={handleAction}
          className="ml-2 font-semibold text-indigo-600 hover:underline"
        >
          Upgrade Plan
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white border-2 border-indigo-100 rounded-2xl p-6 shadow-md text-center max-w-md mx-auto my-6">
      <div className="w-14 h-14 bg-indigo-50 border border-indigo-200 text-indigo-600 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4 shadow-inner">
        ⭐
      </div>
      <h3 className="text-lg font-bold text-gray-900">{title}</h3>
      <p className="text-sm text-gray-600 mt-2 leading-relaxed">{message}</p>

      {limit !== null && currentUsage !== null && (
        <div className="my-4 p-3 bg-gray-50 rounded-xl border border-gray-100 text-xs flex justify-between items-center">
          <span className="text-gray-500">Current Plan Usage:</span>
          <span className="font-bold text-gray-800">
            {currentUsage} / {limit} clients reached
          </span>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-2">
        <button
          onClick={handleAction}
          className="w-full py-2.5 px-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-semibold text-sm rounded-xl shadow transition"
        >
          View Plans & Upgrade to {suggestedTier.toUpperCase()}
        </button>
        <p className="text-[11px] text-gray-400">
          Unlock SOAP/DAP notes, unlimited client capacity & revenue analytics
        </p>
      </div>
    </div>
  );
};

export default UpgradePrompt;

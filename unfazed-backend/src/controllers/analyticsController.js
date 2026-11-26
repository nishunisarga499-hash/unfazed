const mongoose = require('mongoose');
const Payment = require('../models/Payment');
const Session = require('../models/Session');
const Client = require('../models/Client');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { canAccess, getTherapistEntitlements } = require('../services/entitlementService');

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/**
 * GET /api/analytics/overview
 * Returns top-level practice performance metrics:
 * Total Revenue, Monthly Revenue, Active Clients, Completed Sessions, No-Show Rate.
 */
const getAnalyticsOverview = asyncHandler(async (req, res) => {
  const therapistId = req.user._id;

  // Verify entitlement through centralized canAccess
  const accessCheck = await canAccess(therapistId, 'analytics:view');
  if (!accessCheck.allowed) {
    return sendError(res, {
      statusCode: 403,
      message: accessCheck.reason,
      data: {
        upgradeRequired: true,
        upgradeSuggestion: accessCheck.upgradeSuggestion,
      },
    });
  }

  const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

  const [
    revenueAgg,
    monthRevenueAgg,
    activeClientsCount,
    totalClientsCount,
    sessionStatsAgg,
    entitlements,
  ] = await Promise.all([
    // Total Revenue (all-time captured payments)
    Payment.aggregate([
      { $match: { therapist: therapistId, status: 'captured' } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    // Current Month Revenue
    Payment.aggregate([
      {
        $match: {
          therapist: therapistId,
          status: 'captured',
          createdAt: { $gte: startOfMonth },
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    // Active Clients
    Client.countDocuments({ therapist: therapistId, status: 'active' }),
    // Total Clients
    Client.countDocuments({ therapist: therapistId }),
    // Sessions Stats (Total, Completed, Cancelled/No-show)
    Session.aggregate([
      { $match: { therapist: therapistId } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
    // Entitlements
    getTherapistEntitlements(therapistId),
  ]);

  const totalRevenue = revenueAgg[0]?.total || 0;
  const currentMonthRevenue = monthRevenueAgg[0]?.total || 0;
  const totalTransactions = revenueAgg[0]?.count || 0;

  // Process session status breakdown
  let totalSessions = 0;
  let completedSessions = 0;
  let cancelledSessions = 0;
  let confirmedSessions = 0;

  for (const item of sessionStatsAgg) {
    totalSessions += item.count;
    if (item._id === 'completed') completedSessions += item.count;
    if (item._id === 'cancelled' || item._id === 'no-show' || item._id === 'no_show') cancelledSessions += item.count;
    if (item._id === 'confirmed') confirmedSessions += item.count;
  }

  const noShowRate =
    totalSessions > 0 ? Number(((cancelledSessions / totalSessions) * 100).toFixed(1)) : 0;

  return sendSuccess(res, {
    message: 'Analytics overview retrieved successfully',
    data: {
      metrics: {
        totalRevenue,
        currentMonthRevenue,
        totalTransactions,
        activeClients: activeClientsCount,
        totalClients: totalClientsCount,
        totalSessions,
        completedSessions,
        cancelledSessions,
        confirmedSessions,
        noShowRate, // Percentage e.g. 12.5%
      },
      entitlements,
    },
  });
});

/**
 * GET /api/analytics/revenue-trend
 * MongoDB Aggregation Pipeline: Monthly revenue trend grouped by year and month.
 * Restricted to tiers with 'analytics:advanced' access.
 */
const getRevenueTrend = asyncHandler(async (req, res) => {
  const therapistId = req.user._id;

  // Centralized entitlement check
  const accessCheck = await canAccess(therapistId, 'analytics:revenue');
  if (!accessCheck.allowed) {
    return sendError(res, {
      statusCode: 403,
      message: accessCheck.reason,
      data: {
        upgradeRequired: true,
        upgradeSuggestion: accessCheck.upgradeSuggestion,
      },
    });
  }

  // MongoDB Aggregation: Group captured payments by Year and Month
  const rawTrend = await Payment.aggregate([
    {
      $match: {
        therapist: therapistId,
        status: 'captured',
      },
    },
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
        },
        revenue: { $sum: '$amount' },
        transactionCount: { $sum: 1 },
      },
    },
    {
      $sort: {
        '_id.year': 1,
        '_id.month': 1,
      },
    },
  ]);

  const trend = rawTrend.map((item) => {
    const monthIndex = item._id.month - 1;
    const label = `${MONTH_NAMES[monthIndex]} ${item._id.year}`;
    return {
      year: item._id.year,
      month: item._id.month,
      label,
      revenue: item.revenue,
      transactions: item.transactionCount,
    };
  });

  return sendSuccess(res, {
    message: 'Monthly revenue trend retrieved',
    data: {
      trend,
      dataPoints: trend.length,
    },
  });
});

/**
 * GET /api/analytics/sessions-breakdown
 * MongoDB Aggregation Pipeline: Session breakdown by status and no-show rate.
 */
const getSessionsBreakdown = asyncHandler(async (req, res) => {
  const therapistId = req.user._id;

  const accessCheck = await canAccess(therapistId, 'analytics:noshow');
  if (!accessCheck.allowed) {
    return sendError(res, {
      statusCode: 403,
      message: accessCheck.reason,
      data: {
        upgradeRequired: true,
        upgradeSuggestion: accessCheck.upgradeSuggestion,
      },
    });
  }

  const breakdown = await Session.aggregate([
    {
      $match: {
        therapist: therapistId,
      },
    },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
      },
    },
    {
      $sort: { count: -1 },
    },
  ]);

  let totalSessions = 0;
  let cancelledCount = 0;

  const formattedBreakdown = breakdown.map((item) => {
    totalSessions += item.count;
    if (item._id === 'cancelled' || item._id === 'no-show' || item._id === 'no_show') {
      cancelledCount += item.count;
    }
    return {
      status: item._id,
      count: item.count,
    };
  });

  const noShowRate =
    totalSessions > 0 ? Number(((cancelledCount / totalSessions) * 100).toFixed(1)) : 0;

  return sendSuccess(res, {
    message: 'Session status breakdown retrieved',
    data: {
      breakdown: formattedBreakdown,
      totalSessions,
      cancelledCount,
      noShowRate,
    },
  });
});

/**
 * POST /api/analytics/seed-demo
 * Seeds realistic session and payment data for testing the analytics dashboard.
 */
const seedDemoAnalytics = asyncHandler(async (req, res) => {
  const { seedAnalyticsDemoData } = require('../seeds/seedAnalyticsDemo');
  const user = req.user;
  const result = await seedAnalyticsDemoData(user);
  return sendSuccess(res, {
    message: 'Realistic analytics demo data seeded successfully',
    data: result,
  });
});

module.exports = {
  getAnalyticsOverview,
  getRevenueTrend,
  getSessionsBreakdown,
  seedDemoAnalytics,
};

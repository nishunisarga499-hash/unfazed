import api from './axiosInstance';

export const getAnalyticsOverviewAPI = async () => {
  const response = await api.get('/analytics/overview');
  return response.data;
};

export const getRevenueTrendAPI = async () => {
  const response = await api.get('/analytics/revenue-trend');
  return response.data;
};

export const getSessionsBreakdownAPI = async () => {
  const response = await api.get('/analytics/sessions-breakdown');
  return response.data;
};

export const seedAnalyticsDemoAPI = async () => {
  const response = await api.post('/analytics/seed-demo');
  return response.data;
};

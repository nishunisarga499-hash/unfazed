import api from './axiosInstance';

export const getPlansAPI = async () => {
  const response = await api.get('/subscriptions/plans');
  return response.data;
};

export const getCurrentSubscriptionAPI = async () => {
  const response = await api.get('/subscriptions/current');
  return response.data;
};

export const upgradeSubscriptionAPI = async (tierId, billingCycle = 'monthly') => {
  const response = await api.post('/subscriptions/upgrade', { tierId, billingCycle });
  return response.data;
};

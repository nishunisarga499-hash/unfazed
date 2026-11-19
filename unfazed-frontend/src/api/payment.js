import api from './axiosInstance';

export const paymentAPI = {
  // Create Razorpay order for session or package
  createOrder: (payload) => api.post('/api/payments/create-order', payload),

  // Verify HMAC signature and confirm payment
  verifyPayment: (payload) => api.post('/api/payments/verify', payload),

  // Redeem a session using package balance
  redeemPackage: (payload) => api.post('/api/payments/redeem-package', payload),

  // Packages management
  getPackages: (slug) =>
    api.get('/api/payments/packages', { params: slug ? { slug } : {} }),

  createPackage: (data) => api.post('/api/payments/packages', data),

  getClientPackages: (clientId) =>
    api.get(`/api/payments/packages/client/${clientId}`),

  // Payment history for therapist (optional ?clientId=...)
  getHistory: (clientId) =>
    api.get('/api/payments/history', { params: clientId ? { clientId } : {} }),

  // Invoice direct download helper
  getInvoiceDownloadUrl: (paymentId) =>
    `${api.defaults.baseURL || ''}/api/payments/invoices/${paymentId}/download`,
};

export default paymentAPI;

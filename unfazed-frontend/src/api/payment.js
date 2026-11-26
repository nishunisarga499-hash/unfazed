import api from './axiosInstance';

export const paymentAPI = {
  // Create Razorpay order for session or package
  createOrder: (payload) => api.post('/payments/create-order', payload),

  // Verify HMAC signature and confirm payment
  verifyPayment: (payload) => api.post('/payments/verify', payload),

  // Redeem a session using package balance
  redeemPackage: (payload) => api.post('/payments/redeem-package', payload),

  // Packages management
  getPackages: (slug) =>
    api.get('/payments/packages', { params: slug ? { slug } : {} }),

  createPackage: (data) => api.post('/payments/packages', data),

  getClientPackages: (clientId) =>
    api.get(`/payments/packages/client/${clientId}`),

  // Payment history for therapist (optional ?clientId=...)
  getHistory: (clientId) =>
    api.get('/payments/history', { params: clientId ? { clientId } : {} }),

  // Invoice direct download helper
  getInvoiceDownloadUrl: (paymentId) => {
    const base = (api.defaults.baseURL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
    return `${base}/api/payments/invoices/${paymentId}/download`;
  },
};

export default paymentAPI;

import axiosInstance from './axiosInstance';

// ── Therapist CRM API (Protected) ───────────────────────────────────────────
export const listClientsAPI = (params) =>
  axiosInstance.get('/clients', { params });

export const getClientByIdAPI = (id) =>
  axiosInstance.get(`/clients/${id}`);

export const updateClientAPI = (id, data) =>
  axiosInstance.put(`/clients/${id}`, data);

export const archiveClientAPI = (id) =>
  axiosInstance.patch(`/clients/${id}/archive`);

export const resendIntakeLinkAPI = (id) =>
  axiosInstance.post(`/clients/${id}/resend-intake`);

// ── Public / Tokenized Client Intake API ────────────────────────────────────
export const getIntakeByTokenAPI = (token) =>
  axiosInstance.get(`/clients/intake/${token}`);

export const submitIntakeAndConsentAPI = (token, data) =>
  axiosInstance.post(`/clients/intake/${token}`, data);

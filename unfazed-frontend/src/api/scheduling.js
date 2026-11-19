import axiosInstance from './axiosInstance';

// ── Therapist Availability Settings ─────────────────────────────────────────
export const getAvailabilityAPI = () =>
  axiosInstance.get('/scheduling/availability');

export const updateAvailabilityAPI = (data) =>
  axiosInstance.put('/scheduling/availability', data);

export const addBlockedDateAPI = (data) =>
  axiosInstance.post('/scheduling/blocked-dates', data);

export const removeBlockedDateAPI = (id) =>
  axiosInstance.delete(`/scheduling/blocked-dates/${id}`);

// ── Public Slots & Booking (Client) ─────────────────────────────────────────
export const getPublicSlotsAPI = (slug, params) =>
  axiosInstance.get(`/scheduling/public/${slug}/slots`, { params });

export const bookSlotAPI = (data) =>
  axiosInstance.post('/scheduling/book', data);

export const joinWaitlistAPI = (data) =>
  axiosInstance.post('/scheduling/waitlist', data);

// ── Sessions Management ─────────────────────────────────────────────────────
export const listSessionsAPI = (params) =>
  axiosInstance.get('/scheduling/sessions', { params });

export const getSessionByIdAPI = (id) =>
  axiosInstance.get(`/scheduling/sessions/${id}`);

export const rescheduleSessionAPI = (id, data) =>
  axiosInstance.patch(`/scheduling/sessions/${id}/reschedule`, data);

export const cancelSessionAPI = (id, data) =>
  axiosInstance.patch(`/scheduling/sessions/${id}/cancel`, data);

export const getWaitlistAPI = () =>
  axiosInstance.get('/scheduling/waitlist');

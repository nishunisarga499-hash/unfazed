import axiosInstance from './axiosInstance';

export const getMyProfileAPI = () => axiosInstance.get('/therapists/me');
export const updateMyProfileAPI = (data) => axiosInstance.put('/therapists/me', data);
export const getPublicProfileAPI = (slug) => axiosInstance.get(`/therapists/public/${slug}`);
export const checkSlugAvailabilityAPI = (slug) => axiosInstance.get(`/therapists/check-slug/${slug}`);
export const listTherapistsAPI = (params) => axiosInstance.get('/therapists/public', { params });

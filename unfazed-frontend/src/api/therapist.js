/**
 * therapist.js – Therapist profile API service.
 */
import axiosInstance from './axiosInstance';

export const getMyProfileAPI    = ()     => axiosInstance.get('/therapist/profile');
export const updateMyProfileAPI = (data) => axiosInstance.patch('/therapist/profile', data);
export const updateUserInfoAPI  = (data) => axiosInstance.patch('/therapist/user', data);

export const getPublicProfileAPI = (slug)   => axiosInstance.get(`/public/therapist/${slug}`);
export const listTherapistsAPI   = (params) => axiosInstance.get('/public/therapists', { params });

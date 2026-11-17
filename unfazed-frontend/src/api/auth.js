/**
 * auth.js – Auth API service module.
 * All calls go through axiosInstance (JWT auto-attached for protected routes).
 */
import axiosInstance from './axiosInstance';

export const registerAPI = (data) => axiosInstance.post('/auth/register', data);
export const loginAPI    = (data) => axiosInstance.post('/auth/login', data);
export const getMeAPI    = ()     => axiosInstance.get('/auth/me');
export const changePasswordAPI = (data) => axiosInstance.patch('/auth/change-password', data);

import axiosInstance from './axiosInstance';

export const getNotificationsAPI = (params = {}) =>
  axiosInstance.get('/notifications', { params });

export const markNotificationReadAPI = (id) =>
  axiosInstance.patch(`/notifications/${id}/read`);

export const markAllNotificationsReadAPI = () =>
  axiosInstance.patch('/notifications/read-all');

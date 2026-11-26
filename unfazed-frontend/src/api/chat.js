import axiosInstance from './axiosInstance';

export const getConversationsAPI = () =>
  axiosInstance.get('/chat/conversations');

export const getOrCreateConversationAPI = (data) =>
  axiosInstance.post('/chat/conversations', data);

export const getMessagesAPI = (conversationId, params = {}) =>
  axiosInstance.get(`/chat/conversations/${conversationId}/messages`, { params });

export const sendMessageRestAPI = (conversationId, data) =>
  axiosInstance.post(`/chat/conversations/${conversationId}/messages`, data);

export const markMessagesReadAPI = (conversationId) =>
  axiosInstance.patch(`/chat/conversations/${conversationId}/read`);

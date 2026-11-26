import axiosInstance from './axiosInstance';

/**
 * Lists clinical notes with optional filters (role-aware on backend)
 */
export const listNotesAPI = (params = {}) =>
  axiosInstance.get('/notes', { params });

/**
 * Fetches single clinical note by ID
 */
export const getNoteByIdAPI = (id) =>
  axiosInstance.get(`/notes/${id}`);

/**
 * Creates a new clinical note (therapist only)
 */
export const createNoteAPI = (data) =>
  axiosInstance.post('/notes', data);

/**
 * Updates an existing clinical note (therapist only)
 */
export const updateNoteAPI = (id, data) =>
  axiosInstance.put(`/notes/${id}`, data);

/**
 * Deletes a clinical note (therapist only)
 */
export const deleteNoteAPI = (id) =>
  axiosInstance.delete(`/notes/${id}`);

/**
 * Locks or unlocks a note to prevent accidental editing
 */
export const toggleLockNoteAPI = (id, lock) =>
  axiosInstance.patch(`/notes/${id}/lock`, { lock });

/**
 * Retrieves template definitions (SOAP, DAP, Blank) with tier accessibility
 */
export const getNoteTemplatesAPI = () =>
  axiosInstance.get('/notes/templates');

/**
 * Retrieves notes linked to a specific session
 */
export const getNotesBySessionAPI = (sessionId) =>
  axiosInstance.get(`/notes/session/${sessionId}`);

/**
 * Retrieves notes linked to a specific client record
 */
export const getNotesByClientAPI = (clientId) =>
  axiosInstance.get(`/notes/client/${clientId}`);

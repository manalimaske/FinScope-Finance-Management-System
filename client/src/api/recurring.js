import { api } from './client.js';

const data = (response) => response.data.data;

export const listRecurringRules = (params) => api.get('/recurring', { params }).then(data);

export const getUpcomingOccurrences = (params) =>
  api.get('/recurring/upcoming', { params }).then(data);

export const getRecurringRule = (id) => api.get(`/recurring/${id}`).then(data);

export const createRecurringRule = (body) => api.post('/recurring', body).then(data);

export const updateRecurringRule = (id, body) => api.put(`/recurring/${id}`, body).then(data);

export const updateRecurringStatus = (id, status) =>
  api.patch(`/recurring/${id}/status`, { status }).then(data);

export const deleteRecurringRule = (id) => api.delete(`/recurring/${id}`).then(data);

export const processRecurringRules = () => api.post('/recurring/process', {}).then(data);

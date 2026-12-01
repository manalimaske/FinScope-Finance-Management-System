import { api } from './client.js';

const data = (response) => response.data.data;

export const listAccounts = (params) => api.get('/accounts', { params }).then(data);

export const getAccount = (id, params) => api.get(`/accounts/${id}`, { params }).then(data);

export const createAccount = (body) => api.post('/accounts', body).then(data);

export const updateAccount = (id, body) => api.patch(`/accounts/${id}`, body).then(data);

export const archiveAccount = (id) => api.patch(`/accounts/${id}/archive`, {}).then(data);

export const unarchiveAccount = (id) => api.patch(`/accounts/${id}/unarchive`, {}).then(data);

export const deleteAccount = (id) => api.delete(`/accounts/${id}`).then(data);

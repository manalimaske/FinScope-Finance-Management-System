import { api } from './client.js';

const data = (response) => response.data.data;

export const listCategories = (params) => api.get('/categories', { params }).then(data);

export const getCategoryTotals = (params) => api.get('/categories/totals', { params }).then(data);

export const getCategory = (id) => api.get(`/categories/${id}`).then(data);

export const createCategory = (body) => api.post('/categories', body).then(data);

export const updateCategory = (id, body) => api.patch(`/categories/${id}`, body).then(data);

export const archiveCategory = (id) => api.patch(`/categories/${id}/archive`, {}).then(data);

export const unarchiveCategory = (id) => api.patch(`/categories/${id}/unarchive`, {}).then(data);

export const deleteCategory = (id) => api.delete(`/categories/${id}`).then(data);

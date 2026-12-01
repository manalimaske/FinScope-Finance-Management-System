import { api } from './client.js';

const data = (response) => response.data.data;

export const getCurrentBudget = () => api.get('/budgets/current').then(data);

export const listBudgets = (params) => api.get('/budgets', { params }).then(data);

export const getBudget = (id) => api.get(`/budgets/${id}`).then(data);

export const createBudget = (body) => api.post('/budgets', body).then(data);

export const updateBudget = (id, body) => api.put(`/budgets/${id}`, body).then(data);

export const deleteBudget = (id) => api.delete(`/budgets/${id}`).then(data);

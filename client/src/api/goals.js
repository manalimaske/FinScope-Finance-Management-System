import { api } from './client.js';

const data = (response) => response.data.data;

export const listGoals = (params) => api.get('/goals', { params }).then(data);

export const getGoalsSummary = () => api.get('/goals/summary').then(data);

export const getGoal = (id) => api.get(`/goals/${id}`).then(data);

export const createGoal = (body) => api.post('/goals', body).then(data);

export const updateGoal = (id, body) => api.put(`/goals/${id}`, body).then(data);

export const updateGoalStatus = (id, status) =>
  api.patch(`/goals/${id}/status`, { status }).then(data);

export const deleteGoal = (id) => api.delete(`/goals/${id}`).then(data);

export const listContributions = (goalId) => api.get(`/goals/${goalId}/contributions`).then(data);

export const addContribution = (goalId, body) =>
  api.post(`/goals/${goalId}/contributions`, body).then(data);

export const updateContribution = (goalId, cid, body) =>
  api.put(`/goals/${goalId}/contributions/${cid}`, body).then(data);

export const deleteContribution = (goalId, cid) =>
  api.delete(`/goals/${goalId}/contributions/${cid}`).then(data);

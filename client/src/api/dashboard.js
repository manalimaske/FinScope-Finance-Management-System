import { api } from './client.js';

export async function getDashboardSummary(params = {}) {
  const res = await api.get('/dashboard', { params });
  return res.data.data;
}

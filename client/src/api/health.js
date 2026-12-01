import { api } from './client.js';

export async function fetchHealth({ signal } = {}) {
  const response = await api.get('/health', { signal });
  return response.data.data;
}

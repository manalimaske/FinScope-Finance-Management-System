import { api } from './client.js';

const data = (response) => response.data.data;

export const completeSetup = (body) => api.post('/setup', body).then(data);
export const skipSetup = () => api.post('/setup/skip').then(data);

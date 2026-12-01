import { api } from './client.js';

const data = (response) => response.data.data;

/** Submits a new support or contact ticket (rate-limited). */
export const createContactTicket = (body) => api.post('/tickets', body).then(data);

/** Fetches active system-wide announcements for public or authenticated banner displays. */
export const getActiveAnnouncements = () => api.get('/announcements/active').then(data);

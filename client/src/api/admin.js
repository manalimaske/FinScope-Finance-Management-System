import { api } from './client.js';

const data = (response) => response.data.data;

// Dashboard
export const getDashboardMetrics = () => api.get('/admin/dashboard').then(data);

// Users
export const listUsers = (params) => api.get('/admin/users', { params }).then(data);

export const deactivateUser = (id, reason) =>
  api.post(`/admin/users/${id}/deactivate`, { reason }).then(data);

export const reactivateUser = (id) => api.post(`/admin/users/${id}/reactivate`, {}).then(data);

// Default Categories
export const listDefaultCategories = () => api.get('/admin/categories').then(data);

export const createDefaultCategory = (body) => api.post('/admin/categories', body).then(data);

export const updateDefaultCategory = (id, body) =>
  api.put(`/admin/categories/${id}`, body).then(data);

export const archiveDefaultCategory = (id, archive = true) =>
  api.patch(`/admin/categories/${id}/archive`, { archive }).then(data);

// Announcements
export const listAnnouncements = () => api.get('/admin/announcements').then(data);

export const createAnnouncement = (body) => api.post('/admin/announcements', body).then(data);

export const updateAnnouncement = (id, body) =>
  api.put(`/admin/announcements/${id}`, body).then(data);

export const publishAnnouncement = (id) =>
  api.post(`/admin/announcements/${id}/publish`, {}).then(data);

export const unpublishAnnouncement = (id) =>
  api.post(`/admin/announcements/${id}/unpublish`, {}).then(data);

export const deleteAnnouncement = (id) => api.delete(`/admin/announcements/${id}`).then(data);

// Support Tickets
export const listTickets = (params) => api.get('/admin/tickets', { params }).then(data);

export const getTicket = (id) => api.get(`/admin/tickets/${id}`).then(data);

export const replyTicket = (id, body) => api.post(`/admin/tickets/${id}/reply`, body).then(data);

export const updateTicketStatus = (id, status) =>
  api.patch(`/admin/tickets/${id}/status`, { status }).then(data);

// Logs
export const getLogs = (params) => api.get('/admin/logs', { params }).then(data);

// System Health
export const getSystemHealth = () => api.get('/admin/system/health').then(data);

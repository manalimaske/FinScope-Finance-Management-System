import { api } from './client.js';

const data = (response) => response.data.data;

export const listNotifications = (params) => api.get('/notifications', { params }).then(data);

export const getUnreadCount = () => api.get('/notifications/unread-count').then(data);

export const markAsRead = (id) => api.patch(`/notifications/${id}/read`, {}).then(data);

export const markAllAsRead = () => api.post('/notifications/read-all', {}).then(data);

export const deleteNotification = (id) => api.delete(`/notifications/${id}`).then(data);

export const deleteAllRead = () => api.delete('/notifications/read').then(data);

export const getNotificationPreferences = () => api.get('/notifications/preferences').then(data);

export const updateNotificationPreferences = (body) =>
  api.put('/notifications/preferences', body).then(data);

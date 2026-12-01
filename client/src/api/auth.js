import { api } from './client.js';

// Requests made while signed out never try a session refresh on 401.
const anonymous = { skipAuthRefresh: true };
const data = (response) => response.data.data;

export const register = (body) => api.post('/auth/register', body, anonymous).then(data);
export const verifyEmail = (token) =>
  api.post('/auth/verify-email', { token }, anonymous).then(data);
export const resendVerification = (email) =>
  api.post('/auth/resend-verification', { email }, anonymous).then(data);
export const login = (body) => api.post('/auth/login', body, anonymous).then(data);
export const forgotPassword = (email) =>
  api.post('/auth/forgot-password', { email }, anonymous).then(data);
export const resetPassword = (body) => api.post('/auth/reset-password', body, anonymous).then(data);
export const logout = () => api.post('/auth/logout', undefined, anonymous).then(data);

export const getMe = () => api.get('/auth/me').then((response) => data(response).user);
export const logoutAll = () => api.post('/auth/logout-all').then(data);
export const changePassword = (body) => api.post('/auth/change-password', body).then(data);
export const deactivateAccount = (password) =>
  api.post('/auth/deactivate', { password }).then(data);
export const deleteAccount = (password) =>
  api.delete('/auth/account', { data: { password, confirmation: 'DELETE' } }).then(data);

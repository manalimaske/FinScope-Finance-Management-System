import { api } from './client.js';

const data = (response) => response.data.data;

export const getProfile = () => api.get('/profile').then(data);
export const updateProfile = (body) => api.patch('/profile', body).then(data);
export const uploadAvatar = (formData) =>
  api
    .post('/profile/avatar', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
    .then(data);
export const deleteAvatar = () => api.delete('/profile/avatar').then(data);
export const changeEmail = (body) => api.post('/profile/change-email', body).then(data);
export const confirmEmail = (token) => api.post('/profile/confirm-email', { token }).then(data);

export const exportUserData = async () => {
  const response = await api.get('/profile/export', { responseType: 'blob' });
  const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `finscope-export-${Date.now()}.json`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

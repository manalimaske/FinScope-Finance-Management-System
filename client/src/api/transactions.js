import { api } from './client.js';

const data = (response) => response.data.data;

export const listTransactions = (params) => api.get('/transactions', { params }).then(data);

export const getTransaction = (id) => api.get(`/transactions/${id}`).then(data);

export const createTransaction = (body, idempotencyKey) =>
  api
    .post('/transactions', body, {
      headers: {
        'Idempotency-Key': idempotencyKey || crypto.randomUUID(),
      },
    })
    .then(data);

export const updateTransaction = (id, body) => api.patch(`/transactions/${id}`, body).then(data);

export const deleteTransaction = (id) => api.delete(`/transactions/${id}`).then(data);

export const uploadAttachment = (formData) =>
  api
    .post('/transactions/attachments', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    .then(data);

export const deleteAttachment = (id) => api.delete(`/transactions/attachments/${id}`).then(data);

export const getAttachmentUrl = (id) => `/api/transactions/attachments/${id}`;

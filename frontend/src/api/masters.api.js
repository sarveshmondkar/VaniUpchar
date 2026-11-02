// frontend/src/api/masters.api.js
import apiClient from '@/lib/apiClient';

const unwrapPayload = (response) => response?.data?.data ?? response?.data ?? response;

export const mastersApi = {
  options: (types) => apiClient.get('/masters/options', { params: types ? { types: types.join(',') } : {} }).then((response) => unwrapPayload(response)),
  listTypes: () => apiClient.get('/masters/types').then((response) => unwrapPayload(response)),
  listValues: (typeCode) => apiClient.get(`/masters/values/${typeCode}`).then((response) => unwrapPayload(response)),
  createValue: (typeCode, payload) => apiClient.post(`/masters/values/${typeCode}`, payload).then((response) => unwrapPayload(response)),
  updateValue: (id, payload) => apiClient.patch(`/masters/values/${id}`, payload).then((response) => unwrapPayload(response)),
  deleteValue: (id) => apiClient.delete(`/masters/values/${id}`).then((response) => unwrapPayload(response)),
};
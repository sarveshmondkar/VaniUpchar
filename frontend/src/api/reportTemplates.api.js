// frontend/src/api/reportTemplates.api.js
import apiClient from '@/lib/apiClient';

export const getReportTemplates = (params) =>
  apiClient.get('/report-templates', { params }).then((r) => r.data);
export const createReportTemplate = (data) =>
  apiClient.post('/report-templates', data).then((r) => r.data);
export const updateReportTemplate = (id, data) =>
  apiClient.patch(`/report-templates/${id}`, data).then((r) => r.data);
export const renderReportTemplate = (id, caseId) =>
  apiClient.post(`/report-templates/${id}/render`, { caseId }).then((r) => r.data.data);
export const resetReportTemplate = (id) =>
  apiClient.post(`/report-templates/${id}/reset`).then((r) => r.data);
export const deleteReportTemplate = (id) =>
  apiClient.delete(`/report-templates/${id}`).then((r) => r.data);
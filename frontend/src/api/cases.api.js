import api from "@/lib/apiClient";

export const casesApi = {
  list: (params) => api.get("/cases", { params }).then((r) => r.data),
  get: (id) => api.get(`/cases/${id}`).then((r) => r.data.data),
  create: (payload) => api.post("/cases", payload).then((r) => r.data.data),
  update: (id, payload) => api.patch(`/cases/${id}`, payload).then((r) => r.data.data),
  remove: (id) => api.delete(`/cases/${id}`).then((r) => r.data),
  allocate: (id, payload) => api.post(`/cases/${id}/allocate`, payload).then((r) => r.data.data),
  close: (id, payload) => api.post(`/cases/${id}/close`, payload).then((r) => r.data.data),
  allocations: (id) => api.get(`/cases/${id}/allocations`).then((r) => r.data.data),
  timeline: (id) => api.get(`/cases/${id}/timeline`).then((r) => r.data.data),
  progress: (id) => api.get(`/cases/${id}/progress`).then((r) => r.data.data),
  assessments: (caseId) => api.get(`/cases/${caseId}/assessments`).then((r) => r.data.data),
  createAssessment: (caseId, payload) => api.post(`/cases/${caseId}/assessments`, payload).then((r) => r.data.data),
  updateAssessment: (caseId, id, payload) => api.patch(`/cases/${caseId}/assessments/${id}`, payload).then((r) => r.data.data),
};

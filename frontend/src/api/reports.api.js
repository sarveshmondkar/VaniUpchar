import api from "@/lib/apiClient";

export const reportsApi = {
  list: (params) => api.get("/reports", { params }).then((r) => r.data),
  get: (id) => api.get(`/reports/${id}`).then((r) => r.data.data),
  create: (payload) => api.post("/reports", payload).then((r) => r.data.data),
  update: (id, payload) => api.patch(`/reports/${id}`, payload).then((r) => r.data.data),
  submit: (id) => api.post(`/reports/${id}/submit`).then((r) => r.data.data),
  review: (id, payload) => api.post(`/reports/${id}/review`, payload).then((r) => r.data.data),
};

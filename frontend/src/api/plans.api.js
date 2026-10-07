import api from "@/lib/apiClient";

export const plansApi = {
  list: (params) => api.get("/plans", { params }).then((r) => r.data),
  get: (id) => api.get(`/plans/${id}`).then((r) => r.data.data),
  create: (payload) => api.post("/plans", payload).then((r) => r.data.data),
  update: (id, payload) => api.patch(`/plans/${id}`, payload).then((r) => r.data.data),
  submit: (id) => api.post(`/plans/${id}/submit`).then((r) => r.data.data),
  review: (id, payload) => api.post(`/plans/${id}/review`, payload).then((r) => r.data.data),
};

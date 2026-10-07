import api from "@/lib/apiClient";

export const sessionsApi = {
  list: (params) => api.get("/sessions", { params }).then((r) => r.data),
  get: (id) => api.get(`/sessions/${id}`).then((r) => r.data.data),
  create: (payload) => api.post("/sessions", payload).then((r) => r.data.data),
  update: (id, payload) => api.patch(`/sessions/${id}`, payload).then((r) => r.data.data),
};

import api from "@/lib/apiClient";

export const appointmentsApi = {
  list: (params) => api.get("/appointments", { params }).then((r) => r.data.data),
  create: (payload) => api.post("/appointments", payload).then((r) => r.data.data),
  update: (id, payload) => api.patch(`/appointments/${id}`, payload).then((r) => r.data.data),
  cancel: (id, reason) => api.post(`/appointments/${id}/cancel`, { reason }).then((r) => r.data.data),
  missed: (id) => api.post(`/appointments/${id}/missed`).then((r) => r.data.data),
};

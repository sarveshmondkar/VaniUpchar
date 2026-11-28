import api from "@/lib/apiClient";

export const appointmentsApi = {
  list: (params) => api.get("/appointments", { params }).then((r) => r.data.data),
  create: (payload) => api.post("/appointments", payload).then((r) => r.data.data),
  update: (id, payload) => api.patch(`/appointments/${id}`, payload).then((r) => r.data.data),
  cancel: (id, reason, series = false) => api.post(`/appointments/${id}/cancel`, { reason, series }).then((r) => r.data.data),
  workingHours: (userId) => api.get("/appointments/working-hours", { params: userId ? { userId } : {} }).then((r) => r.data.data),
  setWorkingHours: (userId, slots) => api.put(`/appointments/working-hours/${userId}`, { slots }).then((r) => r.data.data),
  arrived: (id) => api.post(`/appointments/${id}/arrived`).then((r) => r.data.data),
  missed: (id) => api.post(`/appointments/${id}/missed`).then((r) => r.data.data),
};

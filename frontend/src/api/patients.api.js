import api from "@/lib/apiClient";

export const patientsApi = {
  list: (params) => api.get("/patients", { params }).then((r) => r.data),
  get: (id) => api.get(`/patients/${id}`).then((r) => r.data.data),
  create: (payload) => api.post("/patients", payload).then((r) => r.data.data),
  update: (id, payload) => api.patch(`/patients/${id}`, payload).then((r) => r.data.data),
  remove: (id) => api.delete(`/patients/${id}`).then((r) => r.data),
};

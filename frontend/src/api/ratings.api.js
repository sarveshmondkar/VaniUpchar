import api from "@/lib/apiClient";

export const ratingsApi = {
  list: (params) => api.get("/ratings", { params }).then((r) => r.data),
  rate: (payload) => api.post("/ratings", payload).then((r) => r.data.data),
  therapistSummary: (id) => api.get(`/ratings/therapists/${id}/summary`).then((r) => r.data.data),
};

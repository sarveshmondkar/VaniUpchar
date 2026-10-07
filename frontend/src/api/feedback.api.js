import api from "@/lib/apiClient";

export const feedbackApi = {
  list: (params) => api.get("/feedback", { params }).then((r) => r.data),
  create: (payload) => api.post("/feedback", payload).then((r) => r.data.data),
};

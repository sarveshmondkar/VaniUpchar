import api from "@/lib/apiClient";

export const dashboardApi = {
  get: () => api.get("/dashboard").then((r) => r.data.data),
  workload: () => api.get("/dashboard/workload").then((r) => r.data.data),
  reviewQueue: () => api.get("/dashboard/review-queue").then((r) => r.data.data),
};

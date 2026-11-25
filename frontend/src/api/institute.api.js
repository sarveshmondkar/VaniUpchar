import api from "@/lib/apiClient";

export const instituteApi = {
  rules: () => api.get("/institute/rules").then((r) => r.data.data),
  updateRules: (payload) => api.put("/institute/rules", payload).then((r) => r.data.data),
};

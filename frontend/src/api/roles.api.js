import api from "@/lib/apiClient";

export const rolesApi = {
  list: () => api.get("/roles").then((r) => r.data.data),
};

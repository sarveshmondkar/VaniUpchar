import api from "@/lib/apiClient";

export const notificationsApi = {
  list: (params) => api.get("/notifications", { params }).then((r) => r.data),
  markAsRead: (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data.data),
  markAllAsRead: () => api.patch("/notifications/read-all").then((r) => r.data),
};

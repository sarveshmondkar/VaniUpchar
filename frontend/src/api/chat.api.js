import api from "@/lib/apiClient";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

export const chatApi = {
  users: () => api.get("/chat/users").then((r) => r.data.data),
  conversations: () => api.get("/chat/conversations").then((r) => r.data.data),
  unread: () => api.get("/chat/unread-count").then((r) => r.data.data.count),
  start: (userId) => api.post("/chat/conversations", { userId }).then((r) => r.data.data),
  get: (id) => api.get(`/chat/conversations/${id}`).then((r) => r.data.data),
  messages: (id, params) =>
    api.get(`/chat/conversations/${id}/messages`, { params }).then((r) => ({
      items: r.data.data,
      nextCursor: r.data.meta?.nextCursor || null,
      peerLastReadAt: r.data.meta?.peerLastReadAt || null,
    })),
  send: (id, payload) => api.post(`/chat/conversations/${id}/messages`, payload).then((r) => r.data.data),
  markRead: (id) => api.post(`/chat/conversations/${id}/read`).then((r) => r.data.data),
  remove: (messageId) => api.delete(`/chat/messages/${messageId}`).then((r) => r.data),
  // The file is sent as the raw request body; the server decides the real type from the name + content.
  upload: (file, onProgress) =>
    api
      .post("/chat/uploads", file, {
        params: { fileName: file.name },
        headers: { "Content-Type": "application/octet-stream" },
        onUploadProgress: (e) => onProgress?.(e.total ? Math.round((e.loaded * 100) / e.total) : 0),
      })
      .then((r) => r.data.data),
  attachmentUrl: (id, download = false) => `${BASE_URL}/chat/attachments/${id}/download${download ? "?download=1" : ""}`,
};
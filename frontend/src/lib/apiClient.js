import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

export const api = axios.create({ baseURL: BASE_URL, withCredentials: true });

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    // A 401 on these auth endpoints means "bad credentials" / "refresh token is dead",
    // not "access token expired" — so they skip the silent refresh-and-retry flow.
    // Every other request (including /auth/me) is retried once after refreshing.
    const isAuthActionEndpoint = /\/auth\/(login|register|refresh|logout)(\?|$)/.test(originalRequest?.url || "");

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthActionEndpoint) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = api.post("/auth/refresh").finally(() => {
            refreshPromise = null;
          });
        }
        await refreshPromise;
        return api(originalRequest);
      } catch (refreshError) {
        // The startup /auth/me check just means "signed out": ProtectedRoute shows the landing page or the login page.
        if (!/\/auth\/me(\?|$)/.test(originalRequest.url || "")) window.location.hash = "#/login";
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// Normalizes the { success, message, data, meta } envelope + surfaces a
// human-readable message for toasts regardless of failure shape.
export function extractErrorMessage(error) {
  const data = error?.response?.data;
  if (data?.errors?.length) return data.errors.map((e) => `${e.field}: ${e.message}`).join(", ");
  return data?.message || error?.message || "Something went wrong";
}

export default api;

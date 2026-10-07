import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": { target: "http://localhost:9082", changeOrigin: true },
      // Live notifications (Socket.IO) share the API origin so the auth cookie is sent.
      "/socket.io": { target: "http://localhost:9082", changeOrigin: true, ws: true },
    },
  },
});

import { io } from "socket.io-client";

let socket = null;

// One shared Socket.IO connection. The HttpOnly access cookie authenticates it
// on the server, so there is nothing to pass here except `withCredentials`.
export function connectSocket() {
  if (!socket) {
    socket = io(import.meta.env.VITE_SOCKET_URL || window.location.origin, { withCredentials: true });
  }
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

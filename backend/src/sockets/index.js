import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import prisma from "../config/prisma.js";

let io = null;

function readCookie(header, name) {
  const entry = (header || "").split(";").find((c) => c.trim().startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.trim().slice(name.length + 1)) : null;
}

// Attaches Socket.IO to the HTTP server. Clients connect with the same
// HttpOnly access cookie used by the REST API and join a private room
// (`user:<id>`) that receives live notifications.
export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: env.corsOrigin, credentials: true },
  });

  io.use(async (socket, next) => {
    try {
      const token = readCookie(socket.handshake.headers.cookie, env.authCookies.accessName);
      if (!token) return next(new Error("Missing authentication cookie"));

      const payload = jwt.verify(token, env.jwt.accessSecret);
      const user = await prisma.user.findFirst({
        where: { id: payload.sub, isActive: true, deletedAt: null },
        select: { id: true, instituteId: true },
      });
      if (!user) return next(new Error("User not found or inactive"));

      socket.data.userId = user.id;
      socket.data.instituteId = user.instituteId;
      next();
    } catch {
      next(new Error("Invalid or expired access token"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(`user:${socket.data.userId}`);
  });

  return io;
}

// Safe no-op when sockets are not initialised (scripts, seed, tests).
export function emitToUser(userId, event, payload) {
  io?.to(`user:${userId}`).emit(event, payload);
}

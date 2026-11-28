import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import prisma from "../config/prisma.js";

let io = null;

// userId -> { instituteId, sockets:Set<socketId> }. In-memory, so presence is
// per server process (use the Socket.IO Redis adapter if you ever scale out).
const online = new Map();

function readCookie(header, name) {
  const entry = (header || "").split(";").find((c) => c.trim().startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.trim().slice(name.length + 1)) : null;
}

export function isUserOnline(userId) {
  return online.has(userId);
}

export function onlineUserIds(instituteId) {
  return [...online.entries()].filter(([, v]) => v.instituteId === instituteId).map(([id]) => id);
}

// Attaches Socket.IO to the HTTP server. Clients connect with the same
// HttpOnly access cookie used by the REST API and join a private room
// (`user:<id>`) for live events plus an institute room (`inst:<id>`) for
// presence updates.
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
        where: { id: payload.sub, isActive: true, deletedAt: null, mustChangePassword: false, role: { isActive: true }, institute: { isActive: true } },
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
    const { userId, instituteId } = socket.data;
    socket.join(`user:${userId}`);
    socket.join(`inst:${instituteId}`);

    let entry = online.get(userId);
    const cameOnline = !entry;
    if (!entry) {
      entry = { instituteId, sockets: new Set() };
      online.set(userId, entry);
    }
    entry.sockets.add(socket.id);

    // Tell this client who is online right now, and everyone else that this user is.
    socket.emit("presence:snapshot", { onlineUserIds: onlineUserIds(instituteId) });
    if (cameOnline) socket.to(`inst:${instituteId}`).emit("presence:update", { userId, online: true, lastSeenAt: null });

    // Typing indicator relay. Only forwarded to the other participant of a
    // conversation the sender actually belongs to.
    socket.on("chat:typing", async (payload) => {
      try {
        const conversationId = payload?.conversationId;
        if (typeof conversationId !== "string") return;
        const conv = await prisma.chatConversation.findFirst({
          where: { id: conversationId, instituteId, OR: [{ userAId: userId }, { userBId: userId }] },
          select: { userAId: true, userBId: true },
        });
        if (!conv) return;
        const peerId = conv.userAId === userId ? conv.userBId : conv.userAId;
        io.to(`user:${peerId}`).emit("chat:typing", { conversationId, userId, typing: !!payload.typing });
      } catch {
        /* typing is best-effort */
      }
    });

    socket.on("disconnect", async () => {
      const current = online.get(userId);
      if (!current) return;
      current.sockets.delete(socket.id);
      if (current.sockets.size > 0) return; // still connected in another tab

      online.delete(userId);
      const lastSeenAt = new Date();
      try {
        await prisma.user.update({ where: { id: userId }, data: { lastSeenAt } });
      } catch {
        /* presence must not crash the server */
      }
      // The user may have reconnected while the DB write was in flight.
      if (!online.has(userId)) io.to(`inst:${instituteId}`).emit("presence:update", { userId, online: false, lastSeenAt });
    });
  });

  return io;
}

// Safe no-op when sockets are not initialised (scripts, seed, tests).
export function emitToUser(userId, event, payload) {
  io?.to(`user:${userId}`).emit(event, payload);
}

export function emitToUsers(userIds, event, payload) {
  for (const id of new Set(userIds)) emitToUser(id, event, payload);
}
import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { getPagination } from "../../utils/queryHelpers.js";
import { emitToUser } from "../../sockets/index.js";

// Called internally by other modules (case allocated, plan submitted, report
// due, ...) as well as exposed for the notification bell UI.
export async function createNotification({ instituteId, userId, type, title, message = null, link = null }) {
  const notification = await prisma.notification.create({ data: { instituteId, userId, type, title, message, link } });
  // Live push to the user's connected browser tabs (no-op if offline).
  emitToUser(userId, "notification:new", notification);
  return notification;
}

export async function listNotifications(instituteId, userId, query) {
  const { page, pageSize, skip, take } = getPagination(query);
  const where = { instituteId, userId, ...(query.isRead ? { isRead: query.isRead === "true" } : {}) };

  const [items, totalItems, unreadCount] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, skip, take }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { instituteId, userId, isRead: false } }),
  ]);

  return { items, page, pageSize, totalItems, unreadCount };
}

export async function markAsRead(instituteId, userId, id) {
  const notification = await prisma.notification.findFirst({ where: { id, instituteId, userId } });
  if (!notification) throw ApiError.notFound("Notification not found");
  return prisma.notification.update({ where: { id }, data: { isRead: true, readAt: new Date() } });
}

export async function markAllAsRead(instituteId, userId) {
  await prisma.notification.updateMany({
    where: { instituteId, userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
}

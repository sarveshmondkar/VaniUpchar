import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess, sendPaginated } from "../../utils/apiResponse.js";
import * as notificationService from "./notification.service.js";

export const listNotifications = asyncHandler(async (req, res) => {
  const { items, page, pageSize, totalItems, unreadCount } = await notificationService.listNotifications(
    req.instituteId,
    req.user.id,
    req.query
  );
  sendPaginated(res, { message: "Notifications fetched", items, page, pageSize, totalItems, meta: { unreadCount } });
});

export const markAsRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markAsRead(req.instituteId, req.user.id, req.params.id);
  sendSuccess(res, { message: "Notification marked as read", data: notification });
});

export const markAllAsRead = asyncHandler(async (req, res) => {
  await notificationService.markAllAsRead(req.instituteId, req.user.id);
  sendSuccess(res, { message: "All notifications marked as read" });
});

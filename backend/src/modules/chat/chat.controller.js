import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess, sendCreated } from "../../utils/apiResponse.js";
import { ApiError } from "../../utils/ApiError.js";
import { filePathFor } from "./chat.files.js";
import * as chatService from "./chat.service.js";

export const listUsers = asyncHandler(async (req, res) => {
  const data = await chatService.listUsers(req.instituteId, req.user, req.query);
  sendSuccess(res, { message: "Users fetched", data });
});

export const listConversations = asyncHandler(async (req, res) => {
  const data = await chatService.listConversations(req.instituteId, req.user);
  sendSuccess(res, { message: "Conversations fetched", data });
});

export const unreadCount = asyncHandler(async (req, res) => {
  const count = await chatService.getUnreadTotal(req.instituteId, req.user.id);
  sendSuccess(res, { message: "Unread count fetched", data: { count } });
});

export const startConversation = asyncHandler(async (req, res) => {
  const data = await chatService.getOrCreateConversation(req.instituteId, req.user, req.body.userId);
  sendSuccess(res, { message: "Conversation ready", data });
});

export const getConversation = asyncHandler(async (req, res) => {
  const data = await chatService.getConversation(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: "Conversation fetched", data });
});

export const listMessages = asyncHandler(async (req, res) => {
  const { items, nextCursor, peerLastReadAt } = await chatService.listMessages(req.instituteId, req.user, req.params.id, req.query);
  sendSuccess(res, { message: "Messages fetched", data: items, meta: { nextCursor, peerLastReadAt } });
});

export const sendMessage = asyncHandler(async (req, res) => {
  const data = await chatService.sendMessage(req.instituteId, req.user, req.params.id, req.body);
  sendCreated(res, "Message sent", data);
});

export const markRead = asyncHandler(async (req, res) => {
  const data = await chatService.markRead(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: "Conversation marked as read", data });
});

export const deleteMessage = asyncHandler(async (req, res) => {
  await chatService.deleteMessage(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: "Message deleted" });
});

// Body is the raw file (express.raw in the route); the name travels in ?fileName=.
export const uploadFile = asyncHandler(async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw ApiError.badRequest("Send the file as the request body (Content-Type: application/octet-stream)");
  const data = await chatService.createUpload(req.instituteId, req.user, req.body, req.query.fileName);
  sendCreated(res, "File uploaded", data);
});

// Images and PDFs open inline (thumbnails / preview); everything else, or
// ?download=1, is sent as an attachment. nosniff stops browsers from
// reinterpreting the stored content type.
export const downloadAttachment = asyncHandler(async (req, res) => {
  const attachment = await chatService.getDownloadableAttachment(req.instituteId, req.user, req.params.id);
  const inline = !req.query.download && (attachment.kind === "IMAGE" || attachment.mimeType === "application/pdf");
  const ascii = attachment.fileName.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");

  res.setHeader("Content-Type", attachment.mimeType);
  res.setHeader("Content-Disposition", `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(attachment.fileName)}`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  res.setHeader("Cache-Control", "private, max-age=3600");
  res.sendFile(filePathFor(attachment.storageKey), (err) => {
    if (err && !res.headersSent) res.status(404).json({ success: false, message: "File not found" });
  });
});
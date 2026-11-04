import express, { Router } from "express";
import * as controller from "./chat.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { MODULES } from "../../constants/modules.js";
import { env } from "../../config/env.js";
import { idParamSchema } from "../../utils/zodHelpers.js";
import {
  listChatUsersQuerySchema,
  startConversationSchema,
  listMessagesQuerySchema,
  sendMessageSchema,
  uploadQuerySchema,
  downloadQuerySchema,
} from "./chat.validation.js";

const router = Router();
router.use(authenticate);

const canView = requirePermission(MODULES.CHAT, "view");
const canSend = requirePermission(MODULES.CHAT, "create");

router.get("/users", canView, validate({ query: listChatUsersQuerySchema }), controller.listUsers);
router.get("/conversations", canView, controller.listConversations);
router.get("/unread-count", canView, controller.unreadCount);
router.post("/conversations", canSend, validate({ body: startConversationSchema }), controller.startConversation);
router.get("/conversations/:id", canView, validate({ params: idParamSchema }), controller.getConversation);
router.get("/conversations/:id/messages", canView, validate({ params: idParamSchema, query: listMessagesQuerySchema }), controller.listMessages);
router.post("/conversations/:id/messages", canSend, validate({ params: idParamSchema, body: sendMessageSchema }), controller.sendMessage);
router.post("/conversations/:id/read", canView, validate({ params: idParamSchema }), controller.markRead);
router.delete("/messages/:id", canSend, validate({ params: idParamSchema }), controller.deleteMessage);

// Raw binary upload — no multipart parser is needed. The limit applies to this route only.
router.post(
  "/uploads",
  canSend,
  express.raw({ type: "application/octet-stream", limit: `${env.chat.maxUploadMb}mb` }),
  validate({ query: uploadQuerySchema }),
  controller.uploadFile
);
router.get("/attachments/:id/download", canView, validate({ params: idParamSchema, query: downloadQuerySchema }), controller.downloadAttachment);

export default router;
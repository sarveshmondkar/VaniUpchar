import { Router } from "express";
import * as controller from "./notification.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { MODULES } from "../../constants/modules.js";
import { idParamSchema } from "../../utils/zodHelpers.js";
import { listNotificationsQuerySchema } from "./notification.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", requirePermission(MODULES.NOTIFICATIONS, "view"), validate({ query: listNotificationsQuerySchema }), controller.listNotifications);
router.patch("/read-all", requirePermission(MODULES.NOTIFICATIONS, "edit"), controller.markAllAsRead);
router.patch("/:id/read", requirePermission(MODULES.NOTIFICATIONS, "edit"), validate({ params: idParamSchema }), controller.markAsRead);

export default router;

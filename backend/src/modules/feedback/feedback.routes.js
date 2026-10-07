import { Router } from "express";
import * as controller from "./feedback.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission, requireRoleCode } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { MODULES } from "../../constants/modules.js";
import { ADMIN_ROLE_CODE, SUPERVISOR_ROLE_CODE } from "../../constants/roles.js";
import { listFeedbackQuerySchema, createFeedbackSchema } from "./feedback.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", requirePermission(MODULES.FEEDBACK, "view"), validate({ query: listFeedbackQuerySchema }), controller.listFeedback);
router.post(
  "/",
  requireRoleCode(ADMIN_ROLE_CODE, SUPERVISOR_ROLE_CODE),
  requirePermission(MODULES.FEEDBACK, "create"),
  validate({ body: createFeedbackSchema }),
  controller.createFeedback
);

export default router;

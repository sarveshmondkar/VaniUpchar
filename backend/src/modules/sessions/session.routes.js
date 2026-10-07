import { Router } from "express";
import * as controller from "./session.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { MODULES } from "../../constants/modules.js";
import { idParamSchema } from "../../utils/zodHelpers.js";
import { listSessionsQuerySchema, createSessionSchema, updateSessionSchema } from "./session.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", requirePermission(MODULES.SESSIONS, "view"), validate({ query: listSessionsQuerySchema }), controller.listSessions);
router.get("/:id", requirePermission(MODULES.SESSIONS, "view"), validate({ params: idParamSchema }), controller.getSession);
router.post("/", requirePermission(MODULES.SESSIONS, "create"), validate({ body: createSessionSchema }), controller.createSession);
router.patch(
  "/:id",
  requirePermission(MODULES.SESSIONS, "edit"),
  validate({ params: idParamSchema, body: updateSessionSchema }),
  controller.updateSession
);

export default router;

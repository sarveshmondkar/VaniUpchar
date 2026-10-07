import { Router } from "express";
import * as controller from "./audit.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { MODULES } from "../../constants/modules.js";
import { listAuditQuerySchema } from "./audit.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", requirePermission(MODULES.AUDIT, "view"), validate({ query: listAuditQuerySchema }), controller.listAuditLogs);

export default router;

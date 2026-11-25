import { Router } from "express";
import * as controller from "./dashboard.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission, requireRoleCode } from "../../middlewares/rbac.middleware.js";
import { MODULES } from "../../constants/modules.js";
import { ADMIN_ROLE_CODE, COORDINATOR_ROLE_CODE, SUPERVISOR_ROLE_CODE } from "../../constants/roles.js";

const router = Router();
router.use(authenticate);

router.get("/", requirePermission(MODULES.DASHBOARD, "view"), controller.getDashboard);
router.get("/review-queue", requireRoleCode(ADMIN_ROLE_CODE, SUPERVISOR_ROLE_CODE), controller.getReviewQueue);
router.get("/workload", requireRoleCode(ADMIN_ROLE_CODE, COORDINATOR_ROLE_CODE), controller.getWorkload);

export default router;

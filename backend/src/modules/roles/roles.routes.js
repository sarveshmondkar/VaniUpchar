import { Router } from "express";
import * as controller from "./roles.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission } from "../../middlewares/rbac.middleware.js";
import { MODULES } from "../../constants/modules.js";

const router = Router();
router.use(authenticate);

router.get("/", requirePermission(MODULES.ROLES, "view"), controller.listRoles);

export default router;

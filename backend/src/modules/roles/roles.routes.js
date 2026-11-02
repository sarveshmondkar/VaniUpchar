import { Router } from "express";
import * as controller from "./roles.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { MODULES } from "../../constants/modules.js";
import { idParamSchema } from "../../utils/zodHelpers.js";
import { createRoleSchema, updateRoleSchema, updateRolePermissionsSchema } from "./roles.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", requirePermission(MODULES.ROLES, "view"), controller.listRoles);
router.get("/:id", requirePermission(MODULES.ROLES, "view"), validate({ params: idParamSchema }), controller.getRole);
router.post("/", requirePermission(MODULES.ROLES, "create"), validate({ body: createRoleSchema }), controller.createRole);
router.patch(
  "/:id",
  requirePermission(MODULES.ROLES, "edit"),
  validate({ params: idParamSchema, body: updateRoleSchema }),
  controller.updateRole
);
router.delete("/:id", requirePermission(MODULES.ROLES, "delete"), validate({ params: idParamSchema }), controller.deleteRole);
router.put(
  "/:id/permissions",
  requirePermission(MODULES.ROLES, "edit"),
  validate({ params: idParamSchema, body: updateRolePermissionsSchema }),
  controller.updateRolePermissions
);

export default router;
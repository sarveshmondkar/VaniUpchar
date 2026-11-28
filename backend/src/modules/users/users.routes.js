import { Router } from "express";
import * as controller from "./users.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { MODULES } from "../../constants/modules.js";
import { idParamSchema } from "../../utils/zodHelpers.js";
import { listUsersQuerySchema, createUserSchema, updateUserSchema, resetPasswordSchema } from "./users.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", requirePermission(MODULES.USERS, "view"), validate({ query: listUsersQuerySchema }), controller.listUsers);
router.get("/:id", requirePermission(MODULES.USERS, "view"), validate({ params: idParamSchema }), controller.getUser);
router.post("/", requirePermission(MODULES.USERS, "create"), validate({ body: createUserSchema }), controller.createUser);
router.patch(
  "/:id",
  requirePermission(MODULES.USERS, "edit"),
  validate({ params: idParamSchema, body: updateUserSchema }),
  controller.updateUser
);
router.post(
  "/:id/reset-password",
  requirePermission(MODULES.USERS, "edit"),
  validate({ params: idParamSchema, body: resetPasswordSchema }),
  controller.resetPassword
);
router.delete("/:id", requirePermission(MODULES.USERS, "delete"), validate({ params: idParamSchema }), controller.deactivateUser);

export default router;

import { Router } from "express";
import * as controller from "./plan.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission, requireRoleCode } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { MODULES } from "../../constants/modules.js";
import { ADMIN_ROLE_CODE, SUPERVISOR_ROLE_CODE } from "../../constants/roles.js";
import { idParamSchema } from "../../utils/zodHelpers.js";
import { listPlansQuerySchema, createPlanSchema, updatePlanSchema, reviewPlanSchema } from "./plan.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", requirePermission(MODULES.THERAPY_PLANS, "view"), validate({ query: listPlansQuerySchema }), controller.listPlans);
router.get("/:id", requirePermission(MODULES.THERAPY_PLANS, "view"), validate({ params: idParamSchema }), controller.getPlan);
router.post("/", requirePermission(MODULES.THERAPY_PLANS, "create"), validate({ body: createPlanSchema }), controller.createPlan);
router.patch(
  "/:id",
  requirePermission(MODULES.THERAPY_PLANS, "edit"),
  validate({ params: idParamSchema, body: updatePlanSchema }),
  controller.updatePlan
);
router.post("/:id/submit", requirePermission(MODULES.THERAPY_PLANS, "edit"), validate({ params: idParamSchema }), controller.submitPlan);

// Supervisor review: approve, or return with remarks.
router.post(
  "/:id/review",
  requireRoleCode(ADMIN_ROLE_CODE, SUPERVISOR_ROLE_CODE),
  validate({ params: idParamSchema, body: reviewPlanSchema }),
  controller.reviewPlan
);

export default router;

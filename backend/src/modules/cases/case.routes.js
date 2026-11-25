import { Router } from "express";
import * as controller from "./case.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission, requireRoleCode } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { MODULES } from "../../constants/modules.js";
import { ADMIN_ROLE_CODE, COORDINATOR_ROLE_CODE } from "../../constants/roles.js";
import { idParamSchema } from "../../utils/zodHelpers.js";
import {
  listCasesQuerySchema,
  createCaseSchema,
  updateCaseSchema,
  allocateCaseSchema,
  closeCaseSchema,
} from "./case.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", requirePermission(MODULES.CASES, "view"), validate({ query: listCasesQuerySchema }), controller.listCases);
router.get("/:id", requirePermission(MODULES.CASES, "view"), validate({ params: idParamSchema }), controller.getCase);
router.get("/:id/allocations", requirePermission(MODULES.CASES, "view"), validate({ params: idParamSchema }), controller.listAllocations);
router.get("/:id/timeline", requirePermission(MODULES.CASES, "view"), validate({ params: idParamSchema }), controller.getTimeline);
router.get("/:id/progress", requirePermission(MODULES.CASES, "view"), validate({ params: idParamSchema }), controller.getProgress);
router.post("/", requirePermission(MODULES.CASES, "create"), validate({ body: createCaseSchema }), controller.createCase);
router.patch(
  "/:id",
  requirePermission(MODULES.CASES, "edit"),
  validate({ params: idParamSchema, body: updateCaseSchema }),
  controller.updateCase
);
router.delete("/:id", requirePermission(MODULES.CASES, "delete"), validate({ params: idParamSchema }), controller.deleteCase);

// Allocation: only the coordinator / admin assign therapists + supervisors.
router.post(
  "/:id/allocate",
  requireRoleCode(ADMIN_ROLE_CODE, COORDINATOR_ROLE_CODE),
  validate({ params: idParamSchema, body: allocateCaseSchema }),
  controller.allocateCase
);

// Closing (improved / discontinued): permission-gated, then scoped in the service
// so a supervisor can only close their own cases.
router.post(
  "/:id/close",
  requirePermission(MODULES.CASES, "edit"),
  validate({ params: idParamSchema, body: closeCaseSchema }),
  controller.closeCase
);

export default router;

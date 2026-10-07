import { Router } from "express";
import * as controller from "./report.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission, requireRoleCode } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { MODULES } from "../../constants/modules.js";
import { ADMIN_ROLE_CODE, SUPERVISOR_ROLE_CODE } from "../../constants/roles.js";
import { idParamSchema } from "../../utils/zodHelpers.js";
import { listReportsQuerySchema, createReportSchema, updateReportSchema, reviewReportSchema } from "./report.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", requirePermission(MODULES.PROGRESS_REPORTS, "view"), validate({ query: listReportsQuerySchema }), controller.listReports);
router.get("/:id", requirePermission(MODULES.PROGRESS_REPORTS, "view"), validate({ params: idParamSchema }), controller.getReport);
router.post("/", requirePermission(MODULES.PROGRESS_REPORTS, "create"), validate({ body: createReportSchema }), controller.createReport);
router.patch(
  "/:id",
  requirePermission(MODULES.PROGRESS_REPORTS, "edit"),
  validate({ params: idParamSchema, body: updateReportSchema }),
  controller.updateReport
);
router.post("/:id/submit", requirePermission(MODULES.PROGRESS_REPORTS, "edit"), validate({ params: idParamSchema }), controller.submitReport);
router.post(
  "/:id/review",
  requireRoleCode(ADMIN_ROLE_CODE, SUPERVISOR_ROLE_CODE),
  validate({ params: idParamSchema, body: reviewReportSchema }),
  controller.reviewReport
);

export default router;

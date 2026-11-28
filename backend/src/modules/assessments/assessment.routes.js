import { Router } from "express";
import * as controller from "./assessment.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { MODULES } from "../../constants/modules.js";
import { caseIdParamSchema, assessmentParamSchema, createAssessmentSchema, updateAssessmentSchema } from "./assessment.validation.js";

// Mounted at /api/cases/:caseId/assessments. Reading follows case access; writing is clinical documentation
// like a therapy plan, so it uses the therapy-plan permissions plus "therapist of this case".
const router = Router({ mergeParams: true });
router.use(authenticate);

router.get("/", requirePermission(MODULES.CASES, "view"), validate({ params: caseIdParamSchema }), controller.list);
router.post("/", requirePermission(MODULES.THERAPY_PLANS, "create"), validate({ params: caseIdParamSchema, body: createAssessmentSchema }), controller.create);
router.patch("/:id", requirePermission(MODULES.THERAPY_PLANS, "edit"), validate({ params: assessmentParamSchema, body: updateAssessmentSchema }), controller.update);

export default router;

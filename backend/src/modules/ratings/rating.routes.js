import { Router } from "express";
import * as controller from "./rating.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission, requireRoleCode } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { MODULES } from "../../constants/modules.js";
import { ADMIN_ROLE_CODE, SUPERVISOR_ROLE_CODE } from "../../constants/roles.js";
import { idParamSchema } from "../../utils/zodHelpers.js";
import { listRatingsQuerySchema, rateCaseSchema } from "./rating.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", requirePermission(MODULES.RATINGS, "view"), validate({ query: listRatingsQuerySchema }), controller.listRatings);
router.get("/therapists/:id/summary", requirePermission(MODULES.RATINGS, "view"), validate({ params: idParamSchema }), controller.therapistSummary);
router.post(
  "/",
  requireRoleCode(ADMIN_ROLE_CODE, SUPERVISOR_ROLE_CODE),
  requirePermission(MODULES.RATINGS, "create"),
  validate({ body: rateCaseSchema }),
  controller.rateCase
);

export default router;

import { Router } from "express";
import * as controller from "./institute.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requireRoleCode } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { ADMIN_ROLE_CODE } from "../../constants/roles.js";
import { updateRulesSchema } from "./institute.validation.js";

const router = Router();
router.use(authenticate);

// Everyone reads the rules (progress bars, rating form); only the admin changes them.
router.get("/rules", controller.getRules);
router.put("/rules", requireRoleCode(ADMIN_ROLE_CODE), validate({ body: updateRulesSchema }), controller.updateRules);

export default router;

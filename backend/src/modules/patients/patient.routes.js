import { Router } from "express";
import * as controller from "./patient.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { MODULES } from "../../constants/modules.js";
import { idParamSchema } from "../../utils/zodHelpers.js";
import { listPatientsQuerySchema, createPatientSchema, updatePatientSchema } from "./patient.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", requirePermission(MODULES.PATIENTS, "view"), validate({ query: listPatientsQuerySchema }), controller.listPatients);
router.get("/:id", requirePermission(MODULES.PATIENTS, "view"), validate({ params: idParamSchema }), controller.getPatient);
router.post("/", requirePermission(MODULES.PATIENTS, "create"), validate({ body: createPatientSchema }), controller.createPatient);
router.patch(
  "/:id",
  requirePermission(MODULES.PATIENTS, "edit"),
  validate({ params: idParamSchema, body: updatePatientSchema }),
  controller.updatePatient
);
router.delete("/:id", requirePermission(MODULES.PATIENTS, "delete"), validate({ params: idParamSchema }), controller.deletePatient);

export default router;

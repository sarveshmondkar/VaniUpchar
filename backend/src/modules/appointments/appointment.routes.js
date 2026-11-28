import { Router } from "express";
import * as controller from "./appointment.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { MODULES } from "../../constants/modules.js";
import { idParamSchema } from "../../utils/zodHelpers.js";
import {
  listAppointmentsQuerySchema,
  createAppointmentSchema,
  updateAppointmentSchema,
  cancelAppointmentSchema,
  workingHoursSchema,
  workingHoursQuerySchema,
  userIdParamSchema,
} from "./appointment.validation.js";

const router = Router();
router.use(authenticate);

const can = (action) => requirePermission(MODULES.APPOINTMENTS, action);

router.get("/", can("view"), validate({ query: listAppointmentsQuerySchema }), controller.list);
router.get("/working-hours", can("view"), validate({ query: workingHoursQuerySchema }), controller.getWorkingHours);
router.put("/working-hours/:userId", can("edit"), validate({ params: userIdParamSchema, body: workingHoursSchema }), controller.setWorkingHours);
router.post("/", can("create"), validate({ body: createAppointmentSchema }), controller.create);
router.patch("/:id", can("edit"), validate({ params: idParamSchema, body: updateAppointmentSchema }), controller.update);
router.post("/:id/cancel", can("edit"), validate({ params: idParamSchema, body: cancelAppointmentSchema }), controller.cancel);
router.post("/:id/arrived", can("edit"), validate({ params: idParamSchema }), controller.arrived);
router.post("/:id/missed", can("edit"), validate({ params: idParamSchema }), controller.missed);

export default router;

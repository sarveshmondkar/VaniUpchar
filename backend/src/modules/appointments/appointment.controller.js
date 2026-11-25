import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendCreated, sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./appointment.service.js";

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Appointments fetched", data: await service.listAppointments(req.instituteId, req.user, req.query) });
});

export const create = asyncHandler(async (req, res) => {
  sendCreated(res, "Appointment booked", await service.createAppointment(req.instituteId, req.user, req.body));
});

export const update = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Appointment updated", data: await service.updateAppointment(req.instituteId, req.user, req.params.id, req.body) });
});

export const cancel = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Appointment cancelled", data: await service.cancelAppointment(req.instituteId, req.user, req.params.id, req.body) });
});

export const missed = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Appointment marked missed", data: await service.markMissed(req.instituteId, req.user, req.params.id) });
});

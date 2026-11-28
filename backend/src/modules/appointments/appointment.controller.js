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

export const arrived = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Patient checked in", data: await service.markArrived(req.instituteId, req.user, req.params.id) });
});

export const missed = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Appointment marked missed", data: await service.markMissed(req.instituteId, req.user, req.params.id) });
});

export const getWorkingHours = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Working hours fetched", data: await service.getWorkingHours(req.instituteId, req.query.userId || req.user.id) });
});

export const setWorkingHours = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Working hours saved", data: await service.setWorkingHours(req.instituteId, req.user, req.params.userId, req.body) });
});

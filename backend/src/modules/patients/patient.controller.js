import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess, sendCreated, sendPaginated } from "../../utils/apiResponse.js";
import * as patientService from "./patient.service.js";

export const listPatients = asyncHandler(async (req, res) => {
  const { items, page, pageSize, totalItems } = await patientService.listPatients(req.instituteId, req.user, req.query);
  sendPaginated(res, { message: "Patients fetched", items, page, pageSize, totalItems });
});

export const getPatient = asyncHandler(async (req, res) => {
  const patient = await patientService.getPatient(req.instituteId, req.user, req.params.id, req);
  sendSuccess(res, { message: "Patient fetched", data: patient });
});

export const createPatient = asyncHandler(async (req, res) => {
  const patient = await patientService.createPatient(req.instituteId, req.user, req.body);
  sendCreated(res, "Patient created", patient);
});

export const updatePatient = asyncHandler(async (req, res) => {
  const patient = await patientService.updatePatient(req.instituteId, req.user, req.params.id, req.body);
  sendSuccess(res, { message: "Patient updated", data: patient });
});

export const deletePatient = asyncHandler(async (req, res) => {
  await patientService.deletePatient(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: "Patient deleted" });
});

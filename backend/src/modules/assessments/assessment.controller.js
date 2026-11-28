import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendCreated, sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./assessment.service.js";

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Assessments fetched", data: await service.listAssessments(req.instituteId, req.user, req.params.caseId) });
});

export const create = asyncHandler(async (req, res) => {
  sendCreated(res, "Assessment recorded", await service.createAssessment(req.instituteId, req.user, req.params.caseId, req.body));
});

export const update = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Assessment updated", data: await service.updateAssessment(req.instituteId, req.user, req.params.caseId, req.params.id, req.body) });
});

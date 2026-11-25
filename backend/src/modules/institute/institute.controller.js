import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./institute.service.js";

export const getRules = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Institute rules fetched", data: await service.getRules(req.instituteId) });
});

export const updateRules = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Institute rules saved", data: await service.updateRules(req.instituteId, req.user, req.body) });
});

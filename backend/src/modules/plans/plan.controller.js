import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess, sendCreated, sendPaginated } from "../../utils/apiResponse.js";
import * as planService from "./plan.service.js";

export const listPlans = asyncHandler(async (req, res) => {
  const { items, page, pageSize, totalItems } = await planService.listPlans(req.instituteId, req.user, req.query);
  sendPaginated(res, { message: "Therapy plans fetched", items, page, pageSize, totalItems });
});

export const getPlan = asyncHandler(async (req, res) => {
  const plan = await planService.getPlan(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: "Therapy plan fetched", data: plan });
});

export const createPlan = asyncHandler(async (req, res) => {
  const plan = await planService.createPlan(req.instituteId, req.user, req.body);
  sendCreated(res, "Therapy plan created", plan);
});

export const updatePlan = asyncHandler(async (req, res) => {
  const plan = await planService.updatePlan(req.instituteId, req.user, req.params.id, req.body);
  sendSuccess(res, { message: "Therapy plan updated", data: plan });
});

export const submitPlan = asyncHandler(async (req, res) => {
  const plan = await planService.submitPlan(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: "Therapy plan submitted for review", data: plan });
});

export const reviewPlan = asyncHandler(async (req, res) => {
  const plan = await planService.reviewPlan(req.instituteId, req.user, req.params.id, req.body);
  sendSuccess(res, { message: `Therapy plan ${plan.status.toLowerCase().replace("_", " ")}`, data: plan });
});

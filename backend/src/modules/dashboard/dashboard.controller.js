import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as dashboardService from "./dashboard.service.js";

export const getDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDashboard(req.instituteId, req.user);
  sendSuccess(res, { message: "Dashboard fetched", data });
});

export const getReviewQueue = asyncHandler(async (req, res) => {
  const data = await dashboardService.getReviewQueue(req.instituteId, req.user);
  sendSuccess(res, { message: "Review queue fetched", data });
});

export const getWorkload = asyncHandler(async (req, res) => {
  const data = await dashboardService.getWorkload(req.instituteId);
  sendSuccess(res, { message: "Workload fetched", data });
});

import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess, sendCreated, sendPaginated } from "../../utils/apiResponse.js";
import * as reportService from "./report.service.js";

export const listReports = asyncHandler(async (req, res) => {
  const { items, page, pageSize, totalItems } = await reportService.listReports(req.instituteId, req.user, req.query);
  sendPaginated(res, { message: "Progress reports fetched", items, page, pageSize, totalItems });
});

export const getReport = asyncHandler(async (req, res) => {
  const report = await reportService.getReport(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: "Progress report fetched", data: report });
});

export const createReport = asyncHandler(async (req, res) => {
  const report = await reportService.createReport(req.instituteId, req.user, req.body);
  sendCreated(res, "Progress report created", report);
});

export const updateReport = asyncHandler(async (req, res) => {
  const report = await reportService.updateReport(req.instituteId, req.user, req.params.id, req.body);
  sendSuccess(res, { message: "Progress report updated", data: report });
});

export const submitReport = asyncHandler(async (req, res) => {
  const report = await reportService.submitReport(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: "Progress report submitted for evaluation", data: report });
});

export const reviewReport = asyncHandler(async (req, res) => {
  const report = await reportService.reviewReport(req.instituteId, req.user, req.params.id, req.body);
  sendSuccess(res, { message: `Progress report ${report.status.toLowerCase()}`, data: report });
});

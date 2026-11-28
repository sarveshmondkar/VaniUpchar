import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess, sendCreated, sendPaginated } from "../../utils/apiResponse.js";
import * as caseService from "./case.service.js";

export const listCases = asyncHandler(async (req, res) => {
  const { items, page, pageSize, totalItems } = await caseService.listCases(req.instituteId, req.user, req.query);
  sendPaginated(res, { message: "Cases fetched", items, page, pageSize, totalItems });
});

export const getCase = asyncHandler(async (req, res) => {
  const caseRecord = await caseService.getCase(req.instituteId, req.user, req.params.id, req);
  sendSuccess(res, { message: "Case fetched", data: caseRecord });
});

export const createCase = asyncHandler(async (req, res) => {
  const caseRecord = await caseService.createCase(req.instituteId, req.user, req.body);
  sendCreated(res, "Case registered", caseRecord);
});

export const updateCase = asyncHandler(async (req, res) => {
  const caseRecord = await caseService.updateCase(req.instituteId, req.user, req.params.id, req.body);
  sendSuccess(res, { message: "Case updated", data: caseRecord });
});

export const deleteCase = asyncHandler(async (req, res) => {
  await caseService.deleteCase(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: "Case deleted" });
});

export const allocateCase = asyncHandler(async (req, res) => {
  const caseRecord = await caseService.allocateCase(req.instituteId, req.user, req.params.id, req.body);
  sendSuccess(res, { message: "Case allocated", data: caseRecord });
});

export const closeCase = asyncHandler(async (req, res) => {
  const caseRecord = await caseService.closeCase(req.instituteId, req.user, req.params.id, req.body);
  sendSuccess(res, { message: `Case marked ${caseRecord.status}`, data: caseRecord });
});

export const listAllocations = asyncHandler(async (req, res) => {
  const rows = await caseService.listAllocations(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: "Allocation history fetched", data: rows });
});

export const getTimeline = asyncHandler(async (req, res) => {
  const events = await caseService.getTimeline(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: "Case timeline fetched", data: events });
});

export const getProgress = asyncHandler(async (req, res) => {
  const goals = await caseService.getProgress(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: "Goal progress fetched", data: goals });
});

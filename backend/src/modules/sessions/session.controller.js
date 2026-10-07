import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess, sendCreated, sendPaginated } from "../../utils/apiResponse.js";
import * as sessionService from "./session.service.js";

export const listSessions = asyncHandler(async (req, res) => {
  const { items, page, pageSize, totalItems } = await sessionService.listSessions(req.instituteId, req.user, req.query);
  sendPaginated(res, { message: "Sessions fetched", items, page, pageSize, totalItems });
});

export const getSession = asyncHandler(async (req, res) => {
  const session = await sessionService.getSession(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: "Session fetched", data: session });
});

export const createSession = asyncHandler(async (req, res) => {
  const session = await sessionService.createSession(req.instituteId, req.user, req.body);
  sendCreated(res, "Session logged", session);
});

export const updateSession = asyncHandler(async (req, res) => {
  const session = await sessionService.updateSession(req.instituteId, req.user, req.params.id, req.body);
  sendSuccess(res, { message: "Session updated", data: session });
});

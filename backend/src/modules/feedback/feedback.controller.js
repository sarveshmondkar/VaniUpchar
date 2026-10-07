import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendCreated, sendPaginated } from "../../utils/apiResponse.js";
import * as feedbackService from "./feedback.service.js";

export const listFeedback = asyncHandler(async (req, res) => {
  const { items, page, pageSize, totalItems } = await feedbackService.listFeedback(req.instituteId, req.user, req.query);
  sendPaginated(res, { message: "Feedback fetched", items, page, pageSize, totalItems });
});

export const createFeedback = asyncHandler(async (req, res) => {
  const feedback = await feedbackService.createFeedback(req.instituteId, req.user, req.body);
  sendCreated(res, "Feedback recorded", feedback);
});

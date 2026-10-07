import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess, sendPaginated } from "../../utils/apiResponse.js";
import * as ratingService from "./rating.service.js";

export const listRatings = asyncHandler(async (req, res) => {
  const { items, page, pageSize, totalItems } = await ratingService.listRatings(req.instituteId, req.user, req.query);
  sendPaginated(res, { message: "Clinical ratings fetched", items, page, pageSize, totalItems });
});

export const rateCase = asyncHandler(async (req, res) => {
  const rating = await ratingService.rateCase(req.instituteId, req.user, req.body);
  sendSuccess(res, { message: "Clinical rating saved", data: rating });
});

export const therapistSummary = asyncHandler(async (req, res) => {
  const summary = await ratingService.therapistSummary(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: "Therapist rating summary fetched", data: summary });
});

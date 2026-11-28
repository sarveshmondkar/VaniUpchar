import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess, sendCreated, sendPaginated } from "../../utils/apiResponse.js";
import * as userService from "./users.service.js";

export const listUsers = asyncHandler(async (req, res) => {
  const { items, page, pageSize, totalItems } = await userService.listUsers(req.instituteId, req.query);
  sendPaginated(res, { message: "Users fetched", items, page, pageSize, totalItems });
});

export const getUser = asyncHandler(async (req, res) => {
  const user = await userService.getUser(req.instituteId, req.params.id);
  sendSuccess(res, { message: "User fetched", data: user });
});

export const createUser = asyncHandler(async (req, res) => {
  const user = await userService.createUser(req.instituteId, req.user, req.body);
  sendCreated(res, "User created", user);
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.updateUser(req.instituteId, req.user, req.params.id, req.body);
  sendSuccess(res, { message: "User updated", data: user });
});

export const deactivateUser = asyncHandler(async (req, res) => {
  await userService.deactivateUser(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: "User deactivated" });
});

export const resetPassword = asyncHandler(async (req, res) => {
  await userService.resetPassword(req.instituteId, req.user, req.params.id, req.body);
  sendSuccess(res, { message: "Password reset" });
});

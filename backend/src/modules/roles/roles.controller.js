import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as roleService from "./roles.service.js";

export const listRoles = asyncHandler(async (req, res) => {
  const roles = await roleService.listRoles(req.instituteId);
  sendSuccess(res, { message: "Roles fetched", data: roles });
});

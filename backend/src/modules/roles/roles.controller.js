import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess, sendCreated } from "../../utils/apiResponse.js";
import * as rolesService from "./roles.service.js";

export const listRoles = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Roles fetched", data: await rolesService.listRoles(req.instituteId) });
});

export const getRole = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Role fetched", data: await rolesService.getRole(req.instituteId, req.params.id) });
});

export const createRole = asyncHandler(async (req, res) => {
  sendCreated(res, "Role created", await rolesService.createRole(req.instituteId, req.user, req.body));
});

export const updateRole = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Role updated", data: await rolesService.updateRole(req.instituteId, req.user, req.params.id, req.body) });
});

export const deleteRole = asyncHandler(async (req, res) => {
  await rolesService.deleteRole(req.instituteId, req.user, req.params.id);
  sendSuccess(res, { message: "Role deleted" });
});

export const updateRolePermissions = asyncHandler(async (req, res) => {
  const role = await rolesService.updateRolePermissions(req.instituteId, req.user, req.params.id, req.body);
  sendSuccess(res, { message: "Role permissions updated", data: role });
});
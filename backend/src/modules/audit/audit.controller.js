import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendPaginated } from "../../utils/apiResponse.js";
import * as auditService from "./audit.service.js";

export const listAuditLogs = asyncHandler(async (req, res) => {
  const { items, page, pageSize, totalItems } = await auditService.listAuditLogs(req.instituteId, req.query);
  sendPaginated(res, { message: "Audit logs fetched", items, page, pageSize, totalItems });
});

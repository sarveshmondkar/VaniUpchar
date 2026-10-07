import { z } from "zod";
import { REPORT_STATUS, REPORT_RECOMMENDATIONS } from "../../constants/statuses.js";

export const listReportsQuerySchema = z.object({
  page: z.string().optional(),
  pageSize: z.string().optional(),
  sortBy: z.string().optional(),
  sortDir: z.enum(["asc", "desc"]).optional(),
  caseId: z.string().uuid().optional(),
  status: z.enum(Object.values(REPORT_STATUS)).optional(),
});

// Session range is computed by the server from the logged sessions.
export const createReportSchema = z.object({
  caseId: z.string().uuid(),
  summary: z.string().min(10).max(8000),
  goalsProgress: z.string().max(8000).optional(),
  recommendation: z.enum(REPORT_RECOMMENDATIONS).optional(),
});

export const updateReportSchema = createReportSchema.omit({ caseId: true }).partial();

export const reviewReportSchema = z
  .object({
    decision: z.enum([REPORT_STATUS.APPROVED, REPORT_STATUS.RETURNED]),
    remarks: z.string().max(3000).optional(),
  })
  .refine((d) => d.decision !== REPORT_STATUS.RETURNED || !!d.remarks?.trim(), {
    message: "Remarks are required when returning a report",
    path: ["remarks"],
  });

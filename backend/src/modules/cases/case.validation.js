import { z } from "zod";
import { CASE_STATUS, CASE_STATUS_LIST, CASE_TYPES, PRIORITIES } from "../../constants/statuses.js";

export const listCasesQuerySchema = z.object({
  page: z.string().optional(),
  pageSize: z.string().optional(),
  sortBy: z.string().optional(),
  sortDir: z.enum(["asc", "desc"]).optional(),
  search: z.string().optional(),
  // comma-separated, e.g. "ALLOCATED,ACTIVE"
  status: z
    .string()
    .refine((v) => v.split(",").every((s) => CASE_STATUS_LIST.includes(s.trim().toUpperCase())), {
      message: `status must be one or more of: ${CASE_STATUS_LIST.join(", ")}`,
    })
    .optional(),
  patientId: z.string().uuid().optional(),
  therapistId: z.string().uuid().optional(),
  supervisorId: z.string().uuid().optional(),
  caseType: z.enum(CASE_TYPES).optional(),
  priority: z.enum(PRIORITIES).optional(),
});

export const createCaseSchema = z.object({
  patientId: z.string().uuid(),
  chiefComplaint: z.string().min(3).max(3000),
  diagnosis: z.string().max(3000).optional(),
  caseType: z.enum(CASE_TYPES).optional(),
  priority: z.enum(PRIORITIES).optional(),
});

// Status + allocation fields are intentionally NOT editable here — they move
// only through the dedicated /allocate and /close endpoints.
export const updateCaseSchema = createCaseSchema.omit({ patientId: true }).partial();

export const allocateCaseSchema = z.object({
  therapistId: z.string().uuid(),
  supervisorId: z.string().uuid(),
  remarks: z.string().max(2000).optional(),
});

export const closeCaseSchema = z
  .object({
    status: z.enum([CASE_STATUS.IMPROVED, CASE_STATUS.DISCONTINUED]),
    reason: z.string().min(3).max(2000).optional(),
    dischargeSummary: z.string().trim().max(20000).optional(),
  })
  .refine((d) => d.status !== CASE_STATUS.DISCONTINUED || !!d.reason, {
    message: "A reason is required when discontinuing a case",
    path: ["reason"],
  });

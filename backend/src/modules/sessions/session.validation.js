import { z } from "zod";
import { SESSION_STATUS } from "../../constants/statuses.js";

export const listSessionsQuerySchema = z.object({
  page: z.string().optional(),
  pageSize: z.string().optional(),
  sortBy: z.string().optional(),
  sortDir: z.enum(["asc", "desc"]).optional(),
  caseId: z.string().uuid().optional(),
  status: z.enum(SESSION_STATUS).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

const notInFuture = (d) => d <= new Date();

export const createSessionSchema = z.object({
  caseId: z.string().uuid(),
  sessionDate: z.coerce.date().refine(notInFuture, { message: "Session date cannot be in the future" }),
  durationMinutes: z.number().int().min(5).max(240).optional(),
  status: z.enum(SESSION_STATUS).default("COMPLETED"),
  activitiesDone: z.string().min(3).max(5000),
  observations: z.string().max(5000).optional(),
  patientResponse: z.string().max(5000).optional(),
  homeAssignment: z.string().max(3000).optional(),
});

// Status and case are fixed once logged (they drive the session counters).
export const updateSessionSchema = createSessionSchema.omit({ caseId: true, status: true }).partial();

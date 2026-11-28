import { z } from "zod";
import { SESSION_STATUS, CUE_LEVELS } from "../../constants/statuses.js";

// Data for one plan goal in this session.
const measureSchema = z
  .object({
    goalId: z.string().uuid(),
    trials: z.number().int().min(1).max(500),
    correct: z.number().int().min(0).max(500),
    cueLevel: z.enum(CUE_LEVELS).optional(),
    notes: z.string().max(1000).optional(),
  })
  .refine((m) => m.correct <= m.trials, { message: "Correct responses cannot exceed trials", path: ["correct"] });

const measuresSchema = z
  .array(measureSchema)
  .max(20)
  .refine((ms) => new Set(ms.map((m) => m.goalId)).size === ms.length, { message: "Each goal can be measured once per session" });

export const listSessionsQuerySchema = z.object({
  page: z.string().optional(),
  pageSize: z.string().optional(),
  sortBy: z.string().optional(),
  sortDir: z.enum(["asc", "desc"]).optional(),
  caseId: z.string().uuid().optional(),
  status: z.enum(SESSION_STATUS).optional(),
  search: z.string().trim().max(100).optional(),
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
  // Logging the session for a booked appointment closes that appointment with the same outcome.
  appointmentId: z.string().uuid().optional(),
  // On update, supplying `measures` replaces the session's measures.
  measures: measuresSchema.optional(),
});

// Status and case are fixed once logged (they drive the session counters).
export const updateSessionSchema = createSessionSchema.omit({ caseId: true, status: true, appointmentId: true }).partial();

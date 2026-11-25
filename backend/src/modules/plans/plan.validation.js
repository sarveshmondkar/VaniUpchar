import { z } from "zod";
import { PLAN_STATUS, GOAL_TYPES, CUE_LEVELS } from "../../constants/statuses.js";

export const listPlansQuerySchema = z.object({
  page: z.string().optional(),
  pageSize: z.string().optional(),
  sortBy: z.string().optional(),
  sortDir: z.enum(["asc", "desc"]).optional(),
  caseId: z.string().uuid().optional(),
  status: z.enum(Object.values(PLAN_STATUS)).optional(),
});

const activitySchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().max(2000).optional(),
  frequency: z.string().max(100).optional(),
});

const goalSchema = z.object({
  goalType: z.enum(GOAL_TYPES).default("SHORT_TERM"),
  description: z.string().min(3).max(2000),
  targetDate: z.coerce.date().optional(),
  baselinePercent: z.number().int().min(0).max(100).optional(),
  targetPercent: z.number().int().min(0).max(100).optional(),
  measurementMethod: z.string().max(300).optional(),
  cueLevel: z.enum(CUE_LEVELS).optional(),
  activities: z.array(activitySchema).min(1, "Each goal needs at least one activity").max(20),
});

export const createPlanSchema = z.object({
  caseId: z.string().uuid(),
  title: z.string().max(200).optional(),
  summary: z.string().max(5000).optional(),
  goals: z.array(goalSchema).min(1, "A therapy plan needs at least one goal").max(20),
});

// Supplying `goals` replaces the whole goal/activity tree.
export const updatePlanSchema = createPlanSchema.omit({ caseId: true }).partial();

export const reviewPlanSchema = z
  .object({
    decision: z.enum([PLAN_STATUS.APPROVED, PLAN_STATUS.CHANGES_REQUESTED]),
    remarks: z.string().max(3000).optional(),
  })
  .refine((d) => d.decision !== PLAN_STATUS.CHANGES_REQUESTED || !!d.remarks?.trim(), {
    message: "Remarks are required when requesting changes",
    path: ["remarks"],
  });

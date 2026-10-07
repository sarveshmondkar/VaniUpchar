import { z } from "zod";
import { FEEDBACK_ENTITY_TYPES } from "../../constants/statuses.js";

export const listFeedbackQuerySchema = z.object({
  page: z.string().optional(),
  pageSize: z.string().optional(),
  caseId: z.string().uuid().optional(),
  therapistId: z.string().uuid().optional(),
  entityType: z.enum(FEEDBACK_ENTITY_TYPES).optional(),
});

export const createFeedbackSchema = z
  .object({
    caseId: z.string().uuid(),
    entityType: z.enum(FEEDBACK_ENTITY_TYPES).default("GENERAL"),
    entityId: z.string().uuid().optional(),
    comment: z.string().min(2).max(3000),
  })
  .refine((d) => d.entityType === "GENERAL" || !!d.entityId, {
    message: "entityId is required unless the feedback is GENERAL",
    path: ["entityId"],
  });

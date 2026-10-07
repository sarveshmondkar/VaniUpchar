import { z } from "zod";

const score = z.number().int().min(1).max(5);

export const listRatingsQuerySchema = z.object({
  page: z.string().optional(),
  pageSize: z.string().optional(),
  caseId: z.string().uuid().optional(),
  therapistId: z.string().uuid().optional(),
});

export const rateCaseSchema = z.object({
  caseId: z.string().uuid(),
  planningScore: score,
  sessionHandlingScore: score,
  documentationScore: score,
  patientRapportScore: score,
  professionalismScore: score,
  remarks: z.string().max(3000).optional(),
});

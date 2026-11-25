import { z } from "zod";
import { RATING_CRITERIA } from "../../constants/statuses.js";

const weight = z.number().int().min(1).max(5);

export const updateRulesSchema = z
  .object({
    reportSessionThreshold: z.number().int().min(1).max(50).optional(),
    ratingWeights: z.object(Object.fromEntries(RATING_CRITERIA.map((k) => [k, weight]))).strict().optional(),
  })
  .strict();

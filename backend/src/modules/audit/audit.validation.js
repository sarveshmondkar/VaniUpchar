import { z } from "zod";

export const listAuditQuerySchema = z.object({
  page: z.string().optional(),
  pageSize: z.string().optional(),
  module: z.string().optional(),
  action: z.string().optional(),
  userId: z.string().uuid().optional(),
  entityType: z.string().optional(),
  entityId: z.string().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

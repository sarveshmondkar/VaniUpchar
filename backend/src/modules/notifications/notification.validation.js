import { z } from "zod";

export const listNotificationsQuerySchema = z.object({
  page: z.string().optional(),
  pageSize: z.string().optional(),
  isRead: z.enum(["true", "false"]).optional(),
});

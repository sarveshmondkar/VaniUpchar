import { z } from "zod";

export const listChatUsersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
});

export const startConversationSchema = z.object({
  userId: z.string().uuid(),
});

export const listMessagesQuerySchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const sendMessageSchema = z
  .object({
    body: z.string().trim().max(4000).optional(),
    attachmentIds: z.array(z.string().uuid()).max(5).optional(),
  })
  .refine((v) => (v.body && v.body.length > 0) || (v.attachmentIds && v.attachmentIds.length > 0), {
    message: "A message needs text or at least one attachment",
  });

export const uploadQuerySchema = z.object({
  fileName: z.string().trim().min(1).max(255),
});

export const downloadQuerySchema = z.object({
  download: z.enum(["1", "true"]).optional(),
});
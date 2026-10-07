import { z } from "zod";

// Reusable Zod fragments shared by every module's validation file.
export const idParamSchema = z.object({ id: z.string().uuid() });

import { z } from "zod";
import { MODULE_LIST } from "../../constants/modules.js";

export const createRoleSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[A-Z0-9_]+$/, "code must be UPPER_SNAKE_CASE"),
  rank: z.number().int().min(1).max(999).optional(),
});

export const updateRoleSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    rank: z.number().int().min(1).max(999),
    isActive: z.boolean(),
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: "Nothing to update" });

const permissionRow = z.object({
  module: z.string().refine((m) => MODULE_LIST.includes(m), { message: `module must be one of: ${MODULE_LIST.join(", ")}` }),
  canView: z.boolean(),
  canCreate: z.boolean(),
  canEdit: z.boolean(),
  canDelete: z.boolean(),
});

export const updateRolePermissionsSchema = z.object({
  permissions: z
    .array(permissionRow)
    .min(1)
    .max(MODULE_LIST.length)
    .refine((rows) => new Set(rows.map((r) => r.module)).size === rows.length, { message: "Each module may appear only once" }),
});
import { z } from "zod";

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colour must be a hex value like #0d9488");

export const typeCodeParamSchema = z.object({ typeCode: z.string().trim().min(1).max(50) });

export const optionsQuerySchema = z.object({
  // comma-separated master type codes, e.g. "DISORDER_TYPE,PRIORITY"
  types: z.string().min(1).max(500).optional(),
});

export const createMasterBodySchema = z.object({
  label: z.string().trim().min(1, "Label is required").max(100),
  systemValue: z.string().trim().min(1, "System value is required").max(60),
  color: color.optional(),
});

// Only these fields can change; typeCode / instituteId can never be edited.
export const updateMasterBodySchema = z
  .object({
    label: z.string().trim().min(1).max(100),
    systemValue: z.string().trim().min(1).max(60),
    color,
    isDefault: z.boolean(),
    isActive: z.boolean(),
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: "Nothing to update" });
import { z } from 'zod';

export const createMasterSchema = z.object({
  body: z.object({
    label: z.string().min(1, 'Label is required').max(100),
    systemValue: z.string().min(1, 'System value is required'),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().default('#d18f24'),
  }),
});

export const updateMasterSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: createMasterSchema.shape.body.partial(),
});

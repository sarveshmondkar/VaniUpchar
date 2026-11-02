import { z } from 'zod';

export const REPORT_TYPE_CODES = ['INITIAL_ASSESSMENT', 'PROGRESS', 'DISCHARGE'];

const sectionSchema = z.object({
  key: z.string().trim().min(1).max(80).regex(/^[A-Za-z0-9_-]+$/, 'Section key may only contain letters, numbers, - and _'),
  title: z.string().trim().min(1, 'Section title is required').max(120),
  placeholder: z.string().max(300).optional().default(''),
  defaultContent: z.string().max(4000).optional().default(''),
});

const sectionsSchema = z
  .array(sectionSchema)
  .min(1, 'At least one section is required')
  .max(20)
  .refine((list) => new Set(list.map((s) => s.key)).size === list.length, { message: 'Section keys must be unique' });

export const listTemplatesQuerySchema = z.object({
  reportType: z.enum(REPORT_TYPE_CODES).optional(),
  search: z.string().trim().max(100).optional(),
});

export const createReportTemplateBodySchema = z.object({
  name: z.string().trim().min(2, 'Template name is required').max(120),
  reportType: z.enum(REPORT_TYPE_CODES),
  description: z.string().trim().max(500).nullable().optional(),
  sections: sectionsSchema,
  isActive: z.boolean().optional().default(true),
});

export const updateReportTemplateBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    reportType: z.enum(REPORT_TYPE_CODES),
    description: z.string().trim().max(500).nullable(),
    sections: sectionsSchema,
    isActive: z.boolean(),
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: 'Nothing to update' });

export const renderTemplateBodySchema = z.object({ caseId: z.string().uuid() });
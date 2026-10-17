import { z } from 'zod';

const sectionSchema = z.object({
  key: z.string().min(1),
  title: z.string().min(1),
  placeholder: z.string().optional().default(''),
  defaultContent: z.string().optional().default(''),
});

const reportTypeSchema = z.enum(['INITIAL_ASSESSMENT', 'PROGRESS', 'DISCHARGE']);

export const createReportTemplateSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Template name is required'),
    reportType: reportTypeSchema,
    description: z.string().optional().nullable(),
    sections: z.array(sectionSchema).min(1, 'At least one section is required'),
    isActive: z.boolean().optional().default(true),
  }),
});

export const updateReportTemplateSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: createReportTemplateSchema.shape.body.partial(),
});

import { z } from "zod";

const text = (max) => z.string().trim().max(max).optional();

export const caseIdParamSchema = z.object({ caseId: z.string().uuid() });
export const assessmentParamSchema = z.object({ caseId: z.string().uuid(), id: z.string().uuid() });

const testRow = z.object({
  name: z.string().trim().min(1).max(150), // e.g. "REEL-3", "Goldman-Fristoe Test of Articulation 3"
  score: z.string().trim().max(100).optional(), // raw / standard score or percentile as written
  interpretation: z.string().trim().max(500).optional(),
});

const fields = {
  assessedAt: z.coerce.date().refine((d) => d <= new Date(), { message: "Assessment date cannot be in the future" }),
  kind: z.enum(["INITIAL", "REASSESSMENT"]),
  caseHistory: text(5000),
  oralMotor: text(3000),
  hearingScreen: z.enum(["PASS", "REFER", "NOT_DONE"]).optional(),
  tests: z.array(testRow).max(20),
  impressions: z.string().trim().min(3).max(5000),
  recommendations: text(3000),
};

export const createAssessmentSchema = z.object({ ...fields, kind: fields.kind.default("INITIAL"), tests: fields.tests.default([]) });
export const updateAssessmentSchema = z
  .object(fields)
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: "Nothing to update" });

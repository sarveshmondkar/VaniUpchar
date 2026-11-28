import { z } from "zod";
import { GENDERS } from "../../constants/statuses.js";

export const listPatientsQuerySchema = z.object({
  page: z.string().optional(),
  pageSize: z.string().optional(),
  sortBy: z.string().optional(),
  sortDir: z.enum(["asc", "desc"]).optional(),
  search: z.string().optional(),
  gender: z.enum(GENDERS).optional(),
});

const patientFields = z.object({
  name: z.string().min(2).max(150),
  dateOfBirth: z.coerce.date().refine((d) => d <= new Date(), { message: "Date of birth cannot be in the future" }).optional(),
  gender: z.enum(GENDERS).optional(),
  phone: z.string().min(7).max(20).optional(),
  guardianName: z.string().max(150).optional(),
  guardianPhone: z.string().min(7).max(20).optional(),
  addressLine: z.string().max(300).optional(),
  city: z.string().max(100).optional(),
  preferredLanguage: z.string().max(60).optional(),
  referredBy: z.string().max(150).optional(),
  notes: z.string().max(5000).optional(),
});

// confirmDuplicate: register anyway after the "possible duplicate" warning.
export const createPatientSchema = patientFields.extend({ confirmDuplicate: z.boolean().optional() });
export const updatePatientSchema = patientFields.partial();

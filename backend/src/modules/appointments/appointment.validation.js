import { z } from "zod";
import { APPOINTMENT_STATUS } from "../../constants/statuses.js";

const MAX_RANGE_DAYS = 62;

export const listAppointmentsQuerySchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    caseId: z.string().uuid().optional(),
    therapistId: z.string().uuid().optional(),
    status: z.enum(APPOINTMENT_STATUS).optional(),
  })
  .refine((q) => !q.from || !q.to || (q.to > q.from && q.to - q.from <= MAX_RANGE_DAYS * 864e5), {
    message: `"to" must be after "from" and at most ${MAX_RANGE_DAYS} days later`,
  });

export const createAppointmentSchema = z.object({
  caseId: z.string().uuid(),
  scheduledAt: z.coerce.date().refine((d) => d > new Date(), { message: "Appointments must be in the future" }),
  durationMinutes: z.number().int().min(10).max(240).optional(),
  notes: z.string().max(2000).optional(),
});

// Reschedule or edit notes; only while still scheduled.
export const updateAppointmentSchema = createAppointmentSchema.omit({ caseId: true }).partial();

export const cancelAppointmentSchema = z.object({
  reason: z.string().trim().min(3).max(300),
});

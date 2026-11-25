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
  // Book the same time weekly, this many visits in total (including the first).
  repeatWeeks: z.number().int().min(1).max(26).optional(),
});

// Reschedule or edit notes; only while still scheduled.
export const updateAppointmentSchema = createAppointmentSchema.omit({ caseId: true, repeatWeeks: true }).partial();

export const cancelAppointmentSchema = z.object({
  reason: z.string().trim().min(3).max(300),
  series: z.boolean().optional(), // also cancel the later visits of the same weekly booking
});

const slotSchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(1).max(1440),
  })
  .refine((s) => s.startMinute < s.endMinute, { message: "A slot must end after it starts" });

export const workingHoursSchema = z.object({
  slots: z
    .array(slotSchema)
    .max(50)
    .refine(
      (slots) => slots.every((a, i) => slots.every((b, j) => i === j || a.weekday !== b.weekday || a.endMinute <= b.startMinute || b.endMinute <= a.startMinute)),
      { message: "Slots on the same day must not overlap" },
    ),
});

export const workingHoursQuerySchema = z.object({ userId: z.string().uuid().optional() });
export const userIdParamSchema = z.object({ userId: z.string().uuid() });

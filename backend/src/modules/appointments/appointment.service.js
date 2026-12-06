import { randomUUID } from "node:crypto";
import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { recordAudit } from "../../utils/auditLogger.js";
import { notifyUsers } from "../../utils/notify.js";
import { emailEnabled, sendEmail, appointmentReminderEmail } from "../../utils/email.js";
import { env } from "../../config/env.js";
import { scopeForUser, findScopedCase } from "../../utils/caseAccess.js";
import { CASE_STATUS, CLOSED_CASE_STATUSES } from "../../constants/statuses.js";
import { THERAPIST_ROLE_CODE } from "../../constants/roles.js";

const INCLUDE = {
  case: { select: { id: true, caseNumber: true, therapistId: true, supervisorId: true, patient: { select: { id: true, name: true } } } },
  therapist: { select: { id: true, name: true } },
};

const DAY = 864e5;
const WEEK = 7 * DAY;
// shortcut: one clinic time zone for every institute (working hours and notification text); add an institute
// time-zone setting when serving other regions. India has no DST, so "+7 days" is always the same local time.
export const CLINIC_TIME_ZONE = "Asia/Kolkata";
export const formatWhen = (d) => new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: CLINIC_TIME_ZONE });
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const localFormat = new Intl.DateTimeFormat("en-US", { timeZone: CLINIC_TIME_ZONE, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

// Weekday (0 = Sunday) and minutes from midnight of an instant, in clinic time.
export function clinicTime(date) {
  const parts = Object.fromEntries(localFormat.formatToParts(new Date(date)).map((p) => [p.type, p.value]));
  return { weekday: WEEKDAYS.indexOf(parts.weekday), minute: Number(parts.hour) * 60 + Number(parts.minute) };
}
const endOf = (a) => new Date(new Date(a.scheduledAt).getTime() + a.durationMinutes * 60000);

async function findScopedAppointment(instituteId, user, id) {
  const appt = await prisma.appointment.findFirst({
    where: { id, instituteId, case: { deletedAt: null, ...scopeForUser(user) } },
    include: INCLUDE,
  });
  if (!appt) throw ApiError.notFound("Appointment not found");
  return appt;
}

function assertScheduled(appt) {
  if (appt.status !== "SCHEDULED") throw ApiError.conflict("Only a scheduled appointment can be changed");
}

// Why a visit can't be booked, or null: it must sit inside the therapist's working hours (when they have any)
// and must not overlap another scheduled visit.
async function bookingProblem(therapistId, scheduledAt, durationMinutes, { excludeIds = [], hours } = {}) {
  hours ??= await prisma.workingHours.findMany({ where: { userId: therapistId } });
  if (hours.length) {
    const { weekday, minute } = clinicTime(scheduledAt);
    const fits = hours.some((h) => h.weekday === weekday && h.startMinute <= minute && minute + durationMinutes <= h.endMinute);
    if (!fits) return "outside the therapist's working hours";
  }

  const start = new Date(scheduledAt);
  const end = new Date(start.getTime() + durationMinutes * 60000);
  const nearby = await prisma.appointment.findMany({
    where: {
      therapistId,
      status: "SCHEDULED",
      ...(excludeIds.length ? { id: { notIn: excludeIds } } : {}),
      scheduledAt: { gte: new Date(start.getTime() - DAY), lt: end },
    },
    select: { scheduledAt: true, durationMinutes: true },
  });
  return nearby.some((a) => endOf(a) > start) ? "the therapist already has an appointment at that time" : null;
}

// Re-allocation hands the case's future visits to the new therapist (inside the allocation transaction).
// A fresh reminder is armed because the new therapist hasn't had one.
// A visit that would overlap one the new therapist already has can't move (appointments_no_overlap), so it is
// cancelled and reported for rebooking instead.
export async function moveVisitsToTherapist(tx, caseId, therapistId) {
  const visits = await tx.appointment.findMany({
    where: { caseId, status: "SCHEDULED", scheduledAt: { gt: new Date() }, therapistId: { not: therapistId } },
    orderBy: { scheduledAt: "asc" },
    select: { id: true, scheduledAt: true, durationMinutes: true },
  });
  const moved = [];
  const cancelled = [];
  for (const v of visits) {
    const end = endOf(v);
    const nearby = await tx.appointment.findMany({
      where: { therapistId, status: "SCHEDULED", scheduledAt: { gte: new Date(v.scheduledAt.getTime() - DAY), lt: end } },
      select: { scheduledAt: true, durationMinutes: true },
    });
    (nearby.some((a) => endOf(a) > v.scheduledAt) ? cancelled : moved).push(v);
  }
  if (moved.length) {
    await tx.appointment.updateMany({ where: { id: { in: moved.map((v) => v.id) } }, data: { therapistId, reminderSentAt: null } });
  }
  if (cancelled.length) {
    await tx.appointment.updateMany({
      where: { id: { in: cancelled.map((v) => v.id) } },
      data: { status: "CANCELLED", cancelReason: "Case re-allocated; the new therapist was already booked at this time" },
    });
  }
  return { moved, cancelled };
}

// Closing or deleting a case cancels its future visits, so nobody turns up and no reminders go out.
export async function cancelFutureVisits(tx, caseId, reason) {
  const { count } = await tx.appointment.updateMany({
    where: { caseId, status: "SCHEDULED", scheduledAt: { gt: new Date() } },
    data: { status: "CANCELLED", cancelReason: reason },
  });
  return count;
}

// Moved visits that fall outside the new therapist's hours or overlap their other visits, so someone can reschedule them.
export async function visitClashes(visits, therapistId) {
  const hours = await prisma.workingHours.findMany({ where: { userId: therapistId } });
  const clashes = [];
  for (const v of visits) {
    const problem = await bookingProblem(therapistId, v.scheduledAt, v.durationMinutes, { excludeIds: [v.id], hours });
    if (problem) clashes.push({ id: v.id, scheduledAt: v.scheduledAt, label: formatWhen(v.scheduledAt), problem });
  }
  return clashes;
}

async function assertBookable(therapistId, scheduledAt, durationMinutes, options) {
  const problem = await bookingProblem(therapistId, scheduledAt, durationMinutes, options);
  if (problem) throw ApiError.conflict(`Can't book: ${problem}`);
}

export async function listAppointments(instituteId, user, query) {
  const from = query.from ?? new Date(new Date().setHours(0, 0, 0, 0));
  const to = query.to ?? new Date(from.getTime() + 7 * DAY);
  return prisma.appointment.findMany({
    where: {
      instituteId,
      case: { deletedAt: null, ...scopeForUser(user) },
      scheduledAt: { gte: from, lt: to },
      ...(query.caseId ? { caseId: query.caseId } : {}),
      ...(query.therapistId ? { therapistId: query.therapistId } : {}),
      ...(query.status ? { status: query.status } : {}),
    },
    orderBy: { scheduledAt: "asc" },
    take: 500,
    include: INCLUDE,
  });
}

// The case's therapist books their own visits; coordinators and admins can book for any case.
// `repeatWeeks` books the same time every week for that many visits, all or nothing.
export async function createAppointment(instituteId, actingUser, { caseId, scheduledAt, durationMinutes = 45, notes, repeatWeeks = 1 }) {
  const caseRecord = await findScopedCase(instituteId, actingUser, caseId);
  if (![CASE_STATUS.ALLOCATED, CASE_STATUS.ACTIVE].includes(caseRecord.status) || !caseRecord.therapistId) {
    throw ApiError.conflict("Appointments can only be booked for an allocated, open case");
  }

  const therapistId = caseRecord.therapistId;
  const dates = Array.from({ length: repeatWeeks }, (_, i) => new Date(new Date(scheduledAt).getTime() + i * WEEK));
  const hours = await prisma.workingHours.findMany({ where: { userId: therapistId } });
  const clashes = [];
  for (const date of dates) {
    const problem = await bookingProblem(therapistId, date, durationMinutes, { hours });
    if (problem) clashes.push({ scheduledAt: date, label: formatWhen(date), problem });
  }
  if (clashes.length && dates.length === 1) throw ApiError.conflict(`Can't book: ${clashes[0].problem}`);
  if (clashes.length) {
    throw new ApiError(409, `${clashes.length} of ${dates.length} weekly visits can't be booked, so none were booked`, clashes);
  }

  // shortcut: the clash check and the insert are not one atomic step, so two simultaneous bookings could both pass; add a DB exclusion constraint if that happens in practice.
  const seriesId = dates.length > 1 ? randomUUID() : null;
  const [created] = await prisma.$transaction(
    dates.map((date) =>
      prisma.appointment.create({
        data: { instituteId, caseId, therapistId, scheduledAt: date, durationMinutes, notes, seriesId, createdById: actingUser.id },
        include: INCLUDE,
      }),
    ),
  );

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "CREATE",
    module: "appointments",
    entityType: "Appointment",
    entityId: created.id,
    newValues: { caseId, scheduledAt, durationMinutes, repeatWeeks, seriesId },
  });
  if (created.therapistId !== actingUser.id) {
    await notifyUsers({
      instituteId,
      userIds: [created.therapistId],
      type: "APPOINTMENT_SCHEDULED",
      title: `${dates.length > 1 ? `${dates.length} weekly appointments` : "Appointment"} booked — ${created.case.caseNumber}`,
      message: `${created.case.patient.name} ${dates.length > 1 ? "from" : "on"} ${formatWhen(scheduledAt)}`,
      link: "/appointments",
    });
  }
  return { ...created, seriesCount: dates.length };
}

export async function updateAppointment(instituteId, actingUser, id, payload) {
  const existing = await findScopedAppointment(instituteId, actingUser, id);
  assertScheduled(existing);
  const scheduledAt = payload.scheduledAt ?? existing.scheduledAt;
  const durationMinutes = payload.durationMinutes ?? existing.durationMinutes;
  if (payload.scheduledAt || payload.durationMinutes) await assertBookable(existing.therapistId, scheduledAt, durationMinutes, { excludeIds: [id] });

  const updated = await prisma.appointment.update({
    where: { id },
    // A new time needs a new reminder.
    data: { ...payload, ...(payload.scheduledAt ? { reminderSentAt: null } : {}) },
    include: INCLUDE,
  });
  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "UPDATE",
    module: "appointments",
    entityType: "Appointment",
    entityId: id,
    oldValues: { scheduledAt: existing.scheduledAt, durationMinutes: existing.durationMinutes },
    newValues: payload,
  });
  return updated;
}

// `series`: also cancel the later scheduled visits of the same weekly booking.
export async function cancelAppointment(instituteId, actingUser, id, { reason, series = false }) {
  const existing = await findScopedAppointment(instituteId, actingUser, id);
  assertScheduled(existing);
  const where =
    series && existing.seriesId
      ? { seriesId: existing.seriesId, instituteId, status: "SCHEDULED", scheduledAt: { gte: existing.scheduledAt } }
      : { id };
  const { count } = await prisma.appointment.updateMany({ where, data: { status: "CANCELLED", cancelReason: reason } });
  const updated = await prisma.appointment.findUnique({ where: { id }, include: INCLUDE });
  await recordAudit({ instituteId, userId: actingUser.id, action: "CANCEL", module: "appointments", entityType: "Appointment", entityId: id, newValues: { reason, series, cancelled: count } });
  return { ...updated, cancelledCount: count };
}

// A no-show: only once the appointment time has passed.
export async function markMissed(instituteId, actingUser, id) {
  const existing = await findScopedAppointment(instituteId, actingUser, id);
  assertScheduled(existing);
  if (existing.scheduledAt > new Date()) throw ApiError.conflict("An appointment can be marked missed only after its start time");
  const updated = await prisma.appointment.update({ where: { id }, data: { status: "MISSED" }, include: INCLUDE });
  await recordAudit({ instituteId, userId: actingUser.id, action: "MISSED", module: "appointments", entityType: "Appointment", entityId: id });
  return updated;
}

export const clinicDay = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: CLINIC_TIME_ZONE }).format(new Date(d)); // YYYY-MM-DD

// Front-desk check-in: the patient for today's visit has arrived. The therapist is told straight away.
export async function markArrived(instituteId, actingUser, id) {
  const existing = await findScopedAppointment(instituteId, actingUser, id);
  assertScheduled(existing);
  if (clinicDay(existing.scheduledAt) !== clinicDay(new Date())) throw ApiError.conflict("Only today's visits can be checked in");
  if (existing.arrivedAt) throw ApiError.conflict("This patient is already checked in");
  const updated = await prisma.appointment.update({ where: { id }, data: { arrivedAt: new Date() }, include: INCLUDE });
  await recordAudit({ instituteId, userId: actingUser.id, action: "UPDATE", module: "appointments", entityType: "Appointment", entityId: id, newValues: { arrived: true } });
  if (updated.therapistId !== actingUser.id) {
    await notifyUsers({
      instituteId,
      userIds: [updated.therapistId],
      type: "PATIENT_ARRIVED",
      title: `${updated.case.patient.name} has arrived`,
      message: `For the ${formatWhen(updated.scheduledAt)} visit (${updated.case.caseNumber}).`,
      link: "/appointments",
    });
  }
  return updated;
}

// In-app reminder to the therapist for visits starting within 24 hours. Each appointment is claimed atomically,
// so overlapping runs (or several server instances) never send the same reminder twice.
export async function sendDueReminders(now = new Date()) {
  const due = await prisma.appointment.findMany({
    where: {
      status: "SCHEDULED",
      reminderSentAt: null,
      scheduledAt: { gt: now, lte: new Date(now.getTime() + DAY) },
      case: { deletedAt: null, status: { notIn: CLOSED_CASE_STATUSES } },
    },
    include: { ...INCLUDE, therapist: { select: { name: true, email: true, isActive: true } } },
    take: 200,
  });
  let sent = 0;
  for (const a of due) {
    const { count } = await prisma.appointment.updateMany({ where: { id: a.id, reminderSentAt: null }, data: { reminderSentAt: now } });
    if (!count) continue;
    await notifyUsers({
      instituteId: a.instituteId,
      userIds: [a.therapistId],
      type: "APPOINTMENT_REMINDER",
      title: `Upcoming appointment — ${a.case.caseNumber}`,
      message: `${a.case.patient.name} on ${formatWhen(a.scheduledAt)}`,
      link: "/appointments",
    });
    // Also by email when Resend is set up. A failed email is logged; the in-app reminder has already gone out.
    if (emailEnabled() && a.therapist.isActive) {
      try {
        await sendEmail({
          to: a.therapist.email,
          ...appointmentReminderEmail({
            name: a.therapist.name,
            patientName: a.case.patient.name,
            caseNumber: a.case.caseNumber,
            when: formatWhen(a.scheduledAt),
            durationMinutes: a.durationMinutes,
            link: `${env.email.appUrl}/#/appointments`,
          }),
          idempotencyKey: `appointment-reminder/${a.id}/${new Date(a.scheduledAt).getTime()}`, // once per visit time
        });
      } catch (err) {
        console.error(`[email] reminder for appointment ${a.id} failed:`, err.message); // eslint-disable-line no-console
      }
    }
    sent++;
  }
  return sent;
}

// ---- Working hours

export async function getWorkingHours(instituteId, userId) {
  return prisma.workingHours.findMany({ where: { instituteId, userId }, orderBy: [{ weekday: "asc" }, { startMinute: "asc" }] });
}

// Replaces a therapist's weekly hours. Therapists set their own; coordinators and admins set anyone's.
// Visits already booked are kept even if they now fall outside the hours.
export async function setWorkingHours(instituteId, actingUser, userId, { slots }) {
  if (actingUser.role.code === THERAPIST_ROLE_CODE && actingUser.id !== userId) {
    throw ApiError.forbidden("Therapists can only set their own working hours");
  }
  const target = await prisma.user.findFirst({ where: { id: userId, instituteId, isActive: true, deletedAt: null, role: { code: THERAPIST_ROLE_CODE } } });
  if (!target) throw ApiError.notFound("Therapist not found");

  await prisma.$transaction([
    prisma.workingHours.deleteMany({ where: { userId } }),
    prisma.workingHours.createMany({ data: slots.map((slot) => ({ instituteId, userId, ...slot })) }),
  ]);
  await recordAudit({ instituteId, userId: actingUser.id, action: "UPDATE", module: "appointments", entityType: "WorkingHours", entityId: userId, newValues: { slots: slots.length } });
  return getWorkingHours(instituteId, userId);
}

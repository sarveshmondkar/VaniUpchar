import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { recordAudit } from "../../utils/auditLogger.js";
import { notifyUsers } from "../../utils/notify.js";
import { scopeForUser, findScopedCase } from "../../utils/caseAccess.js";
import { CASE_STATUS } from "../../constants/statuses.js";

const INCLUDE = {
  case: { select: { id: true, caseNumber: true, therapistId: true, supervisorId: true, patient: { select: { id: true, name: true } } } },
  therapist: { select: { id: true, name: true } },
};

const DAY = 864e5;
// shortcut: one time zone for every institute's notification text; add an institute time-zone setting when serving other regions.
const formatWhen = (d) => new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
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

// A therapist cannot be booked twice for overlapping times.
async function assertNoOverlap(therapistId, scheduledAt, durationMinutes, excludeId) {
  const start = new Date(scheduledAt);
  const end = new Date(start.getTime() + durationMinutes * 60000);
  const nearby = await prisma.appointment.findMany({
    where: {
      therapistId,
      status: "SCHEDULED",
      ...(excludeId ? { id: { not: excludeId } } : {}),
      scheduledAt: { gte: new Date(start.getTime() - DAY), lt: end },
    },
    select: { scheduledAt: true, durationMinutes: true },
  });
  if (nearby.some((a) => endOf(a) > start)) throw ApiError.conflict("The therapist already has an appointment at that time");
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
export async function createAppointment(instituteId, actingUser, { caseId, scheduledAt, durationMinutes = 45, notes }) {
  const caseRecord = await findScopedCase(instituteId, actingUser, caseId);
  if (![CASE_STATUS.ALLOCATED, CASE_STATUS.ACTIVE].includes(caseRecord.status) || !caseRecord.therapistId) {
    throw ApiError.conflict("Appointments can only be booked for an allocated, open case");
  }
  await assertNoOverlap(caseRecord.therapistId, scheduledAt, durationMinutes);

  const created = await prisma.appointment.create({
    data: { instituteId, caseId, therapistId: caseRecord.therapistId, scheduledAt, durationMinutes, notes, createdById: actingUser.id },
    include: INCLUDE,
  });

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "CREATE",
    module: "appointments",
    entityType: "Appointment",
    entityId: created.id,
    newValues: { caseId, scheduledAt, durationMinutes },
  });
  if (created.therapistId !== actingUser.id) {
    await notifyUsers({
      instituteId,
      userIds: [created.therapistId],
      type: "APPOINTMENT_SCHEDULED",
      title: `Appointment booked — ${created.case.caseNumber}`,
      message: `${created.case.patient.name} on ${formatWhen(scheduledAt)}`,
      link: "/appointments",
    });
  }
  return created;
}

export async function updateAppointment(instituteId, actingUser, id, payload) {
  const existing = await findScopedAppointment(instituteId, actingUser, id);
  assertScheduled(existing);
  const scheduledAt = payload.scheduledAt ?? existing.scheduledAt;
  const durationMinutes = payload.durationMinutes ?? existing.durationMinutes;
  if (payload.scheduledAt || payload.durationMinutes) await assertNoOverlap(existing.therapistId, scheduledAt, durationMinutes, id);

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

export async function cancelAppointment(instituteId, actingUser, id, { reason }) {
  const existing = await findScopedAppointment(instituteId, actingUser, id);
  assertScheduled(existing);
  const updated = await prisma.appointment.update({ where: { id }, data: { status: "CANCELLED", cancelReason: reason }, include: INCLUDE });
  await recordAudit({ instituteId, userId: actingUser.id, action: "CANCEL", module: "appointments", entityType: "Appointment", entityId: id, newValues: { reason } });
  return updated;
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

// In-app reminder to the therapist for visits starting within 24 hours. Each appointment is claimed atomically,
// so overlapping runs (or several server instances) never send the same reminder twice.
export async function sendDueReminders(now = new Date()) {
  const due = await prisma.appointment.findMany({
    where: { status: "SCHEDULED", reminderSentAt: null, scheduledAt: { gt: now, lte: new Date(now.getTime() + DAY) } },
    include: INCLUDE,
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
    sent++;
  }
  return sent;
}

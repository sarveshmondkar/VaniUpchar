import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { getPagination, getSorting, excludeSoftDeleted } from "../../utils/queryHelpers.js";
import { recordAudit } from "../../utils/auditLogger.js";
import { notifyCaseAllocated, notifyCaseClosed, notifyUsers } from "../../utils/notify.js";
import { THERAPIST_ROLE_CODE, SUPERVISOR_ROLE_CODE } from "../../constants/roles.js";
import { scopeForUser, findScopedCase } from "../../utils/caseAccess.js";
import { getRules } from "../institute/institute.service.js";
import { moveVisitsToTherapist, visitClashes, cancelFutureVisits, formatWhen } from "../appointments/appointment.service.js";
import { CASE_STATUS, CLOSED_CASE_STATUSES, REPORT_STATUS, PLAN_STATUS } from "../../constants/statuses.js";

// True when an active case has enough sessions (the institute's threshold) for the next progress report.
export const reportDueWhere = (threshold) => ({
  status: CASE_STATUS.ACTIVE,
  sessionsSinceLastReport: { gte: threshold },
  reports: { none: { status: REPORT_STATUS.SUBMITTED } },
});
export const SUBMITTED_REPORT_INCLUDE = { where: { status: REPORT_STATUS.SUBMITTED }, select: { id: true }, take: 1 };

const withReportDue = (threshold) => ({ reports, ...c }) => {
  const underReview = (reports?.length || 0) > 0;
  return {
    ...c,
    reportUnderReview: underReview,
    reportDue: c.status === CASE_STATUS.ACTIVE && c.sessionsSinceLastReport >= threshold && !underReview,
  };
};

const CASE_LIST_INCLUDE = {
  patient: { select: { id: true, name: true, patientCode: true, gender: true, dateOfBirth: true } },
  therapist: { select: { id: true, name: true } },
  supervisor: { select: { id: true, name: true } },
  reports: SUBMITTED_REPORT_INCLUDE,
};

export async function listCases(instituteId, user, query) {
  const { page, pageSize, skip, take } = getPagination(query);
  const { reportSessionThreshold } = await getRules(instituteId);
  const orderBy = getSorting(query, ["caseNumber", "createdAt", "allocatedAt", "status", "priority"]);

  let statusFilter = {};
  if (query.status) {
    const statuses = query.status.split(",").map((s) => s.trim().toUpperCase());
    statusFilter = statuses.length === 1 ? { status: statuses[0] } : { status: { in: statuses } };
  }

  const where = excludeSoftDeleted({
    instituteId,
    ...scopeForUser(user),
    ...statusFilter,
    ...(query.patientId ? { patientId: query.patientId } : {}),
    ...(query.therapistId ? { therapistId: query.therapistId } : {}),
    ...(query.supervisorId ? { supervisorId: query.supervisorId } : {}),
    ...(query.caseType ? { caseType: query.caseType } : {}),
    ...(query.priority ? { priority: query.priority } : {}),
    ...(query.reportDue === "true" ? reportDueWhere(reportSessionThreshold) : {}),
    ...(query.search
      ? {
          OR: [
            { caseNumber: { contains: query.search, mode: "insensitive" } },
            { patient: { name: { contains: query.search, mode: "insensitive" } } },
            { patient: { patientCode: { contains: query.search, mode: "insensitive" } } },
          ],
        }
      : {}),
  });

  const [items, totalItems] = await Promise.all([
    prisma.case.findMany({ where, orderBy, skip, take, include: CASE_LIST_INCLUDE }),
    prisma.case.count({ where }),
  ]);

  return { items: items.map(withReportDue(reportSessionThreshold)), page, pageSize, totalItems };
}

// `req` (optional) adds the IP address to the access log entry.
export async function getCase(instituteId, user, id, req) {
  const caseRecord = await prisma.case.findFirst({
    where: { id, instituteId, deletedAt: null, ...scopeForUser(user) },
    include: {
      patient: true,
      therapist: { select: { id: true, name: true, email: true, qualification: true } },
      supervisor: { select: { id: true, name: true, email: true, qualification: true } },
      reports: SUBMITTED_REPORT_INCLUDE,
      _count: { select: { plans: true, sessions: true, reports: true } },
    },
  });
  if (!caseRecord) throw ApiError.notFound("Case not found");
  await recordAudit({ instituteId, userId: user.id, action: "VIEW", module: "cases", entityType: "Case", entityId: id, req });
  const { reportSessionThreshold } = await getRules(instituteId);
  return withReportDue(reportSessionThreshold)(caseRecord);
}

export async function createCase(instituteId, actingUser, payload) {
  const patient = await prisma.patient.findFirst({ where: { id: payload.patientId, instituteId, deletedAt: null } });
  if (!patient) throw ApiError.badRequest("Invalid patientId for this institute");

  const created = await prisma.$transaction(async (tx) => {
    const { caseSeq } = await tx.institute.update({
      where: { id: instituteId },
      data: { caseSeq: { increment: 1 } },
      select: { caseSeq: true },
    });
    const caseNumber = `CS-${new Date().getFullYear()}-${String(caseSeq).padStart(4, "0")}`;

    return tx.case.create({
      data: { instituteId, caseNumber, createdById: actingUser.id, ...payload },
    });
  });

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "CREATE",
    module: "cases",
    entityType: "Case",
    entityId: created.id,
    newValues: payload,
  });

  return created;
}

export async function updateCase(instituteId, actingUser, id, payload) {
  const existing = await findScopedCase(instituteId, actingUser, id);
  if (CLOSED_CASE_STATUSES.includes(existing.status)) throw ApiError.conflict("Closed cases cannot be edited");

  const updated = await prisma.case.update({ where: { id }, data: { ...payload, updatedById: actingUser.id } });

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "UPDATE",
    module: "cases",
    entityType: "Case",
    entityId: id,
    oldValues: existing,
    newValues: payload,
  });

  return updated;
}

export async function deleteCase(instituteId, actingUser, id) {
  const existing = await prisma.case.findFirst({ where: { id, instituteId, deletedAt: null } });
  if (!existing) throw ApiError.notFound("Case not found");
  if (existing.sessionsCompleted > 0) throw ApiError.conflict("A case with logged sessions cannot be deleted");

  const cancelledVisits = await prisma.$transaction(async (tx) => {
    await tx.case.update({ where: { id }, data: { deletedAt: new Date() } });
    const cancelled = await cancelFutureVisits(tx, id, "Case deleted");
    await recordAudit({ instituteId, userId: actingUser.id, action: "DELETE", module: "cases", entityType: "Case", entityId: id, newValues: { cancelledVisits: cancelled }, tx });
    return cancelled;
  });
  return { cancelledVisits };
}

// First allocation and any later re-allocation both go through here.
export async function allocateCase(instituteId, actingUser, id, { therapistId, supervisorId, remarks }) {
  const existing = await prisma.case.findFirst({ where: { id, instituteId, deletedAt: null } });
  if (!existing) throw ApiError.notFound("Case not found");
  if (CLOSED_CASE_STATUSES.includes(existing.status)) throw ApiError.conflict("Closed cases cannot be allocated");
  if (existing.therapistId === therapistId && existing.supervisorId === supervisorId) {
    throw ApiError.conflict("Case is already allocated to this therapist and supervisor");
  }

  const [therapist, supervisor] = await Promise.all([
    prisma.user.findFirst({
      where: { id: therapistId, instituteId, isActive: true, deletedAt: null, role: { code: THERAPIST_ROLE_CODE } },
      select: { id: true, name: true },
    }),
    prisma.user.findFirst({
      where: { id: supervisorId, instituteId, isActive: true, deletedAt: null, role: { code: SUPERVISOR_ROLE_CODE } },
      select: { id: true, name: true },
    }),
  ]);
  if (!therapist) throw ApiError.badRequest("therapistId must be an active user with the Therapist role");
  if (!supervisor) throw ApiError.badRequest("supervisorId must be an active user with the Supervisor role");

  const now = new Date();
  let moved = [];
  let cancelledVisits = [];
  const updated = await prisma.$transaction(async (tx) => {
    // Booked visits follow the case to the new therapist.
    if (existing.therapistId && existing.therapistId !== therapistId) ({ moved, cancelled: cancelledVisits } = await moveVisitsToTherapist(tx, id, therapistId));

    // Close the previous allocation (re-allocation) before opening a new one.
    await tx.caseAllocation.updateMany({ where: { caseId: id, releasedAt: null }, data: { releasedAt: now } });

    await tx.caseAllocation.create({
      data: {
        instituteId,
        caseId: id,
        therapistId,
        supervisorId,
        allocatedById: actingUser.id,
        allocatedAt: now,
        remarks,
      },
    });

    const caseRecord = await tx.case.update({
      where: { id },
      data: {
        therapistId,
        supervisorId,
        allocatedAt: now,
        status: existing.status === CASE_STATUS.REGISTERED ? CASE_STATUS.ALLOCATED : existing.status,
        updatedById: actingUser.id,
      },
      include: CASE_LIST_INCLUDE,
    });

    await recordAudit({
      instituteId,
      userId: actingUser.id,
      action: "ALLOCATE",
      module: "cases",
      entityType: "Case",
      entityId: id,
      oldValues: { therapistId: existing.therapistId, supervisorId: existing.supervisorId },
      newValues: { therapistId, supervisorId, remarks, ...(moved.length ? { movedVisits: moved.length } : {}), ...(cancelledVisits.length ? { cancelledVisits: cancelledVisits.length } : {}) },
      tx,
    });
    return caseRecord;
  });

  let clashes = [];
  if (moved.length || cancelledVisits.length) {
    clashes = [
      ...(await visitClashes(moved, therapistId)),
      ...cancelledVisits.map((v) => ({ id: v.id, scheduledAt: v.scheduledAt, label: formatWhen(v.scheduledAt), problem: "cancelled, the new therapist was already booked; rebook it" })),
    ];
    const total = moved.length + cancelledVisits.length;
    const count = `${total} booked visit${total === 1 ? "" : "s"}`;
    await notifyUsers({
      instituteId,
      userIds: [therapistId],
      type: "APPOINTMENTS_MOVED",
      title: `${count} moved to you — ${existing.caseNumber}`,
      message: clashes.length ? `${clashes.length} clash with your schedule and need rescheduling: ${clashes.map((c) => c.label).join(", ")}` : "They fit your working hours.",
      link: "/appointments",
    });
    await notifyUsers({
      instituteId,
      userIds: [existing.therapistId],
      type: "APPOINTMENTS_MOVED",
      title: `${count} handed over — ${existing.caseNumber}`,
      message: `The case was re-allocated to ${therapist.name}.`,
      link: "/appointments",
    });
  }

  await notifyCaseAllocated({
    instituteId,
    therapist,
    supervisor,
    caseRecord: updated,
    patientName: updated.patient?.name,
  });

  return { ...updated, movedVisits: moved.length, visitClashes: clashes };
}

// A case stays open until it has completely improved or is discontinued.
export async function closeCase(instituteId, actingUser, id, { status, reason, dischargeSummary }) {
  const existing = await findScopedCase(instituteId, actingUser, id);

  if (CLOSED_CASE_STATUSES.includes(existing.status)) throw ApiError.conflict("Case is already closed");
  if (status === CASE_STATUS.IMPROVED && existing.status !== CASE_STATUS.ACTIVE) {
    throw ApiError.badRequest("Only an active case (with an approved therapy plan) can be marked as improved");
  }

  const now = new Date();
  let cancelled = 0;
  const updated = await prisma.$transaction(async (tx) => {
    await tx.caseAllocation.updateMany({ where: { caseId: id, releasedAt: null }, data: { releasedAt: now } });
    const caseRecord = await tx.case.update({
      where: { id },
      data: { status, closedAt: now, closureReason: reason ?? null, dischargeSummary: dischargeSummary || null, updatedById: actingUser.id },
    });
    cancelled = await cancelFutureVisits(tx, id, `Case closed (${status.toLowerCase()})`);

    await recordAudit({
      instituteId,
      userId: actingUser.id,
      action: "UPDATE",
      module: "cases",
      entityType: "Case",
      entityId: id,
      oldValues: { status: existing.status },
      newValues: { status, reason, ...(cancelled ? { cancelledVisits: cancelled } : {}) },
      tx,
    });
    return caseRecord;
  });

  const recipients = [existing.therapistId, existing.supervisorId].filter((uid) => uid && uid !== actingUser.id);
  await notifyCaseClosed({ instituteId, userIds: recipients, caseRecord: updated, status });

  return { ...updated, cancelledVisits: cancelled };
}

export async function listAllocations(instituteId, user, caseId) {
  await findScopedCase(instituteId, user, caseId);
  return prisma.caseAllocation.findMany({
    where: { caseId, instituteId },
    orderBy: { allocatedAt: "desc" },
    include: {
      therapist: { select: { id: true, name: true } },
      supervisor: { select: { id: true, name: true } },
      allocatedBy: { select: { id: true, name: true } },
    },
  });
}

// Chronological case file: plans, sessions, reports and supervisor feedback.
export async function getTimeline(instituteId, user, caseId) {
  await findScopedCase(instituteId, user, caseId);

  const [plans, sessions, reports, feedback] = await Promise.all([
    prisma.therapyPlan.findMany({
      where: { caseId, instituteId },
      select: { id: true, version: true, status: true, createdAt: true, submittedAt: true, reviewedAt: true },
    }),
    prisma.therapySession.findMany({
      where: { caseId, instituteId, deletedAt: null },
      select: { id: true, sessionNumber: true, sessionDate: true, status: true, createdAt: true },
    }),
    prisma.progressReport.findMany({
      where: { caseId, instituteId },
      select: { id: true, reportNumber: true, fromSession: true, toSession: true, status: true, createdAt: true, reviewedAt: true },
    }),
    prisma.supervisorFeedback.findMany({
      where: { caseId, instituteId },
      select: { id: true, entityType: true, entityId: true, comment: true, createdAt: true, supervisor: { select: { id: true, name: true } } },
    }),
  ]);

  const events = [
    ...plans.map((p) => ({ type: "PLAN", at: p.createdAt, ...p })),
    ...sessions.map((s) => ({ type: "SESSION", at: s.sessionDate, ...s })),
    ...reports.map((r) => ({ type: "REPORT", at: r.createdAt, ...r })),
    ...feedback.map((f) => ({ type: "FEEDBACK", at: f.createdAt, ...f })),
  ];
  return events.sort((a, b) => new Date(b.at) - new Date(a.at));
}

// Goal-by-goal outcome data: baseline and target from the plan, then accuracy per session.
// Covers every approved plan version, so data stays readable after a plan is revised.
export async function getProgress(instituteId, user, caseId) {
  await findScopedCase(instituteId, user, caseId);
  const plans = await prisma.therapyPlan.findMany({
    where: { caseId, instituteId, status: PLAN_STATUS.APPROVED },
    orderBy: { version: "desc" },
    select: {
      id: true,
      version: true,
      goals: {
        orderBy: { order: "asc" },
        include: {
          measures: {
            where: { session: { deletedAt: null } },
            include: { session: { select: { sessionNumber: true, sessionDate: true } } },
            orderBy: { session: { sessionNumber: "asc" } },
          },
        },
      },
    },
  });

  return plans.flatMap((plan, i) =>
    plan.goals
      // Older plan versions only matter where they hold data.
      .filter((g) => i === 0 || g.measures.length)
      .map(({ measures, planId: _p, ...goal }) => ({
        ...goal,
        planId: plan.id,
        planVersion: plan.version,
        isCurrentPlan: i === 0,
        points: measures.map((m) => ({
          sessionNumber: m.session.sessionNumber,
          sessionDate: m.session.sessionDate,
          trials: m.trials,
          correct: m.correct,
          accuracy: Math.round((m.correct / m.trials) * 100),
          cueLevel: m.cueLevel,
        })),
      })),
  );
}

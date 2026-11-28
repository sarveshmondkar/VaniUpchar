import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { getPagination, getSorting } from "../../utils/queryHelpers.js";
import { recordAudit } from "../../utils/auditLogger.js";
import { notifyUsers } from "../../utils/notify.js";
import { scopeForUser, findScopedCase, assertCaseTherapist } from "../../utils/caseAccess.js";
import { CASE_STATUS, PLAN_STATUS, REPORT_STATUS } from "../../constants/statuses.js";
import { getRules } from "../institute/institute.service.js";

const SESSION_INCLUDE = {
  createdBy: { select: { id: true, name: true } },
  plan: { select: { id: true, version: true } },
  case: { select: { id: true, caseNumber: true, therapistId: true, supervisorId: true } },
  measures: { include: { goal: { select: { id: true, description: true, order: true } } }, orderBy: { goal: { order: "asc" } } },
};

// Measures may only point at goals of the plan the session was delivered under.
async function assertGoalsInPlan(planId, measures) {
  if (!measures?.length) return;
  const ids = measures.map((m) => m.goalId);
  const found = await prisma.therapyGoal.count({ where: { planId, id: { in: ids } } });
  if (found !== ids.length) throw ApiError.badRequest("Every measured goal must belong to the session's therapy plan");
}

const measuresCreate = (measures) => measures.map(({ goalId, trials, correct, cueLevel, notes }) => ({ goalId, trials, correct, cueLevel, notes }));

async function findScopedSession(instituteId, user, id) {
  const session = await prisma.therapySession.findFirst({
    where: { id, instituteId, deletedAt: null, case: { deletedAt: null, ...scopeForUser(user) } },
    include: SESSION_INCLUDE,
  });
  if (!session) throw ApiError.notFound("Session not found");
  return session;
}

export async function listSessions(instituteId, user, query) {
  const { page, pageSize, skip, take } = getPagination(query);
  const orderBy = getSorting(query, ["sessionDate", "sessionNumber", "createdAt"], "sessionDate");

  const where = {
    instituteId,
    deletedAt: null,
    case: {
      deletedAt: null,
      ...scopeForUser(user),
      // Search by patient name, patient code or case number.
      ...(query.search
        ? {
            OR: [
              { caseNumber: { contains: query.search, mode: "insensitive" } },
              { patient: { name: { contains: query.search, mode: "insensitive" } } },
              { patient: { patientCode: { contains: query.search, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    ...(query.caseId ? { caseId: query.caseId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.from || query.to
      ? { sessionDate: { ...(query.from ? { gte: query.from } : {}), ...(query.to ? { lte: query.to } : {}) } }
      : {}),
  };

  const [items, totalItems] = await Promise.all([
    prisma.therapySession.findMany({
      where,
      orderBy,
      skip,
      take,
      include: { createdBy: { select: { id: true, name: true } }, case: { select: { id: true, caseNumber: true, patient: { select: { name: true } } } }, measures: true },
    }),
    prisma.therapySession.count({ where }),
  ]);

  return { items, page, pageSize, totalItems };
}

export async function getSession(instituteId, user, id) {
  return findScopedSession(instituteId, user, id);
}

export async function createSession(instituteId, actingUser, payload) {
  const caseRecord = await findScopedCase(instituteId, actingUser, payload.caseId);
  assertCaseTherapist(caseRecord, actingUser);

  if (caseRecord.status !== CASE_STATUS.ACTIVE) {
    throw ApiError.conflict("Sessions can be logged only after the supervisor has approved the therapy plan");
  }

  const plan = await prisma.therapyPlan.findFirst({
    where: { caseId: caseRecord.id, status: PLAN_STATUS.APPROVED },
    orderBy: { version: "desc" },
  });
  if (!plan) throw ApiError.conflict("No approved therapy plan found for this case");

  const { measures, appointmentId, ...fields } = payload;
  await assertGoalsInPlan(plan.id, measures);
  if (appointmentId) {
    const appt = await prisma.appointment.findFirst({ where: { id: appointmentId, instituteId, caseId: caseRecord.id } });
    if (!appt) throw ApiError.badRequest("Appointment not found for this case");
    if (appt.status !== "SCHEDULED") throw ApiError.conflict("This appointment is already closed");
  }

  const { created, sinceLastReport } = await prisma.$transaction(async (tx) => {
    const { _max } = await tx.therapySession.aggregate({ where: { caseId: caseRecord.id }, _max: { sessionNumber: true } });

    const session = await tx.therapySession.create({
      data: {
        ...fields,
        instituteId,
        planId: plan.id,
        sessionNumber: (_max.sessionNumber ?? 0) + 1,
        createdById: actingUser.id,
        ...(measures?.length ? { measures: { create: measuresCreate(measures) } } : {}),
      },
      include: SESSION_INCLUDE,
    });

    if (appointmentId) {
      // Guarded on SCHEDULED so two concurrent logs can't both claim the appointment.
      const { count } = await tx.appointment.updateMany({
        where: { id: appointmentId, status: "SCHEDULED" },
        data: { status: payload.status, sessionId: session.id },
      });
      if (!count) throw ApiError.conflict("This appointment is already closed");
    }

    // Only completed sessions count towards the report trigger.
    let counter = caseRecord.sessionsSinceLastReport;
    if (payload.status === "COMPLETED") {
      const updatedCase = await tx.case.update({
        where: { id: caseRecord.id },
        data: { sessionsCompleted: { increment: 1 }, sessionsSinceLastReport: { increment: 1 } },
        select: { sessionsSinceLastReport: true },
      });
      counter = updatedCase.sessionsSinceLastReport;
    }
    return { created: session, sinceLastReport: counter };
  });

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "CREATE",
    module: "sessions",
    entityType: "TherapySession",
    entityId: created.id,
    newValues: { caseId: caseRecord.id, sessionNumber: created.sessionNumber, status: created.status },
  });

  // Fire the "progress report due" alert exactly when the threshold is crossed.
  const { reportSessionThreshold } = await getRules(instituteId);
  if (payload.status === "COMPLETED" && sinceLastReport === reportSessionThreshold) {
    await notifyUsers({
      instituteId,
      userIds: [caseRecord.therapistId, caseRecord.supervisorId],
      type: "REPORT_DUE",
      title: `Progress report due — ${caseRecord.caseNumber}`,
      message: `${reportSessionThreshold} sessions completed since the last report.`,
      link: `/cases/${caseRecord.id}`,
    });
  }

  return { ...created, reportDue: sinceLastReport >= reportSessionThreshold };
}

export async function updateSession(instituteId, actingUser, id, payload) {
  const existing = await findScopedSession(instituteId, actingUser, id);
  assertCaseTherapist(existing.case, actingUser);

  // Sessions covered by a submitted/approved report are part of the clinical record.
  const locked = await prisma.progressReport.count({
    where: {
      caseId: existing.caseId,
      status: { in: [REPORT_STATUS.SUBMITTED, REPORT_STATUS.APPROVED] },
      toSession: { gte: existing.sessionNumber },
    },
  });
  if (locked > 0) throw ApiError.conflict("This session is covered by a submitted progress report and can no longer be edited");

  const { measures, ...fields } = payload;
  await assertGoalsInPlan(existing.planId, measures);

  const updated = await prisma.therapySession.update({
    where: { id },
    data: { ...fields, ...(measures ? { measures: { deleteMany: {}, create: measuresCreate(measures) } } : {}) },
    include: SESSION_INCLUDE,
  });

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "UPDATE",
    module: "sessions",
    entityType: "TherapySession",
    entityId: id,
    newValues: payload,
  });

  return updated;
}

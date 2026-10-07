import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { getPagination, getSorting } from "../../utils/queryHelpers.js";
import { recordAudit } from "../../utils/auditLogger.js";
import { notifyUsers } from "../../utils/notify.js";
import { scopeForUser, findScopedCase, assertCaseTherapist } from "../../utils/caseAccess.js";
import { CASE_STATUS, PLAN_STATUS, REPORT_STATUS, REPORT_SESSION_THRESHOLD } from "../../constants/statuses.js";

const SESSION_INCLUDE = {
  createdBy: { select: { id: true, name: true } },
  plan: { select: { id: true, version: true } },
  case: { select: { id: true, caseNumber: true, therapistId: true, supervisorId: true } },
};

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
    case: { deletedAt: null, ...scopeForUser(user) },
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
      include: { createdBy: { select: { id: true, name: true } }, case: { select: { id: true, caseNumber: true } } },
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

  const { created, sinceLastReport } = await prisma.$transaction(async (tx) => {
    const { _max } = await tx.therapySession.aggregate({ where: { caseId: caseRecord.id }, _max: { sessionNumber: true } });

    const session = await tx.therapySession.create({
      data: {
        ...payload,
        instituteId,
        planId: plan.id,
        sessionNumber: (_max.sessionNumber ?? 0) + 1,
        createdById: actingUser.id,
      },
      include: SESSION_INCLUDE,
    });

    // Only completed sessions count towards the 10-session report trigger.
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
  if (payload.status === "COMPLETED" && sinceLastReport === REPORT_SESSION_THRESHOLD) {
    await notifyUsers({
      instituteId,
      userIds: [caseRecord.therapistId, caseRecord.supervisorId],
      type: "REPORT_DUE",
      title: `Progress report due — ${caseRecord.caseNumber}`,
      message: `${REPORT_SESSION_THRESHOLD} sessions completed since the last report.`,
      link: `/cases/${caseRecord.id}`,
    });
  }

  return { ...created, reportDue: sinceLastReport >= REPORT_SESSION_THRESHOLD };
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

  const updated = await prisma.therapySession.update({ where: { id }, data: payload, include: SESSION_INCLUDE });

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

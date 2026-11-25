import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { getPagination, getSorting } from "../../utils/queryHelpers.js";
import { recordAudit } from "../../utils/auditLogger.js";
import { notifyUsers } from "../../utils/notify.js";
import { scopeForUser, findScopedCase, assertCaseTherapist, assertCaseSupervisor } from "../../utils/caseAccess.js";
import { getRules } from "../institute/institute.service.js";
import { CASE_STATUS, REPORT_STATUS, OPEN_REPORT_STATUSES } from "../../constants/statuses.js";
import { computeGoalOutcomes, computeAttendance, formatGoalOutcomes } from "../../utils/goalOutcomes.js";

// What the supervisor reviews is frozen; drafts and returned reports show live data.
const FROZEN_STATUSES = [REPORT_STATUS.SUBMITTED, REPORT_STATUS.APPROVED];

const REPORT_INCLUDE = {
  createdBy: { select: { id: true, name: true } },
  reviewedBy: { select: { id: true, name: true } },
  case: {
    select: {
      id: true,
      caseNumber: true,
      status: true,
      therapistId: true,
      supervisorId: true,
      patient: { select: { id: true, name: true, patientCode: true } },
    },
  },
};

async function findScopedReport(instituteId, user, id) {
  const report = await prisma.progressReport.findFirst({
    where: { id, instituteId, case: { deletedAt: null, ...scopeForUser(user) } },
    include: REPORT_INCLUDE,
  });
  if (!report) throw ApiError.notFound("Progress report not found");
  return report;
}

export async function listReports(instituteId, user, query) {
  const { page, pageSize, skip, take } = getPagination(query);
  const orderBy = getSorting(query, ["createdAt", "submittedAt", "reportNumber", "status"]);

  const where = {
    instituteId,
    case: { deletedAt: null, ...scopeForUser(user) },
    ...(query.caseId ? { caseId: query.caseId } : {}),
    ...(query.status ? { status: query.status } : {}),
  };

  const [items, totalItems] = await Promise.all([
    prisma.progressReport.findMany({
      where,
      orderBy,
      skip,
      take,
      include: {
        case: { select: { id: true, caseNumber: true, patient: { select: { id: true, name: true } } } },
        createdBy: { select: { id: true, name: true } },
      },
    }),
    prisma.progressReport.count({ where }),
  ]);

  return { items, page, pageSize, totalItems };
}

// Includes the sessions the report covers so the reviewer can cross-check.
export async function getReport(instituteId, user, id) {
  const report = await findScopedReport(instituteId, user, id);
  const sessions = await prisma.therapySession.findMany({
    where: { caseId: report.caseId, deletedAt: null, sessionNumber: { gte: report.fromSession, lte: report.toSession } },
    orderBy: { sessionNumber: "asc" },
    select: { id: true, sessionNumber: true, sessionDate: true, status: true, activitiesDone: true, observations: true },
  });
  const frozen = FROZEN_STATUSES.includes(report.status) && report.snapshot;
  const [goalOutcomes, attendance] = frozen
    ? [report.snapshot.goals, report.snapshot.attendance]
    : await Promise.all([
        computeGoalOutcomes(report.caseId, report.fromSession, report.toSession),
        computeAttendance(report.caseId, report.fromSession, report.toSession),
      ]);
  return { ...report, sessions, goalOutcomes, attendance };
}

export async function createReport(instituteId, actingUser, { caseId, ...fields }) {
  const caseRecord = await findScopedCase(instituteId, actingUser, caseId);
  assertCaseTherapist(caseRecord, actingUser);

  if (caseRecord.status !== CASE_STATUS.ACTIVE) throw ApiError.conflict("Progress reports can only be written for an active case");

  const open = await prisma.progressReport.findFirst({ where: { caseId, status: { in: OPEN_REPORT_STATUSES } } });
  if (open) throw ApiError.conflict("This case already has a progress report that is in draft, under review or returned");

  const last = await prisma.progressReport.findFirst({ where: { caseId }, orderBy: { reportNumber: "desc" } });
  const fromSession = last ? last.toSession + 1 : 1;

  const completed = await prisma.therapySession.findMany({
    where: { caseId, deletedAt: null, status: "COMPLETED", sessionNumber: { gte: fromSession } },
    orderBy: { sessionNumber: "asc" },
    select: { sessionNumber: true },
  });
  const { reportSessionThreshold } = await getRules(instituteId);
  if (completed.length < reportSessionThreshold) {
    throw ApiError.badRequest(
      `A progress report needs at least ${reportSessionThreshold} completed sessions since the last report (${completed.length} so far)`
    );
  }

  const toSession = completed[completed.length - 1].sessionNumber;
  // Left blank, "progress against goals" starts from the recorded goal data for the clinician to edit.
  if (!fields.goalsProgress?.trim()) {
    fields.goalsProgress = formatGoalOutcomes(await computeGoalOutcomes(caseId, fromSession, toSession)) || undefined;
  }

  const created = await prisma.progressReport.create({
    data: {
      instituteId,
      caseId,
      reportNumber: last ? last.reportNumber + 1 : 1,
      fromSession,
      toSession,
      createdById: actingUser.id,
      ...fields,
    },
    include: REPORT_INCLUDE,
  });

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "CREATE",
    module: "progress_reports",
    entityType: "ProgressReport",
    entityId: created.id,
    newValues: { caseId, reportNumber: created.reportNumber, fromSession, toSession: created.toSession },
  });

  return created;
}

export async function updateReport(instituteId, actingUser, id, payload) {
  const existing = await findScopedReport(instituteId, actingUser, id);
  assertCaseTherapist(existing.case, actingUser);

  if (![REPORT_STATUS.DRAFT, REPORT_STATUS.RETURNED].includes(existing.status)) {
    throw ApiError.conflict("Only a draft report or one returned by the supervisor can be edited");
  }

  const updated = await prisma.progressReport.update({ where: { id }, data: payload, include: REPORT_INCLUDE });

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "UPDATE",
    module: "progress_reports",
    entityType: "ProgressReport",
    entityId: id,
    newValues: payload,
  });

  return updated;
}

export async function submitReport(instituteId, actingUser, id) {
  const existing = await findScopedReport(instituteId, actingUser, id);
  assertCaseTherapist(existing.case, actingUser);

  if (![REPORT_STATUS.DRAFT, REPORT_STATUS.RETURNED].includes(existing.status)) {
    throw ApiError.conflict("Only a draft report or one returned by the supervisor can be submitted");
  }
  if (!existing.case.supervisorId) throw ApiError.conflict("This case has no supervisor allocated");

  const submittedAt = new Date();
  const [goals, attendance, staff] = await Promise.all([
    computeGoalOutcomes(existing.caseId, existing.fromSession, existing.toSession),
    computeAttendance(existing.caseId, existing.fromSession, existing.toSession),
    prisma.case.findUnique({ where: { id: existing.caseId }, select: { therapist: { select: { name: true } }, supervisor: { select: { name: true } } } }),
  ]);
  const snapshot = {
    capturedAt: submittedAt,
    reportNumber: existing.reportNumber,
    caseNumber: existing.case.caseNumber,
    patient: { name: existing.case.patient.name, patientCode: existing.case.patient.patientCode },
    therapistName: staff?.therapist?.name ?? null,
    supervisorName: staff?.supervisor?.name ?? null,
    fromSession: existing.fromSession,
    toSession: existing.toSession,
    attendance,
    goals,
    summary: existing.summary,
    goalsProgress: existing.goalsProgress,
    recommendation: existing.recommendation,
  };

  const updated = await prisma.progressReport.update({
    where: { id },
    data: { status: REPORT_STATUS.SUBMITTED, submittedAt, snapshot, reviewedById: null, reviewedAt: null, supervisorRemarks: null },
    include: REPORT_INCLUDE,
  });

  await recordAudit({ instituteId, userId: actingUser.id, action: "SUBMIT", module: "progress_reports", entityType: "ProgressReport", entityId: id });

  await notifyUsers({
    instituteId,
    userIds: [existing.case.supervisorId],
    type: "REPORT_SUBMITTED",
    title: `Progress report #${existing.reportNumber} submitted — ${existing.case.caseNumber}`,
    message: `Patient: ${existing.case.patient.name}`,
    link: `/reports/${id}`,
  });

  return updated;
}

export async function reviewReport(instituteId, actingUser, id, { decision, remarks }) {
  const existing = await findScopedReport(instituteId, actingUser, id);
  assertCaseSupervisor(existing.case, actingUser);

  if (existing.status !== REPORT_STATUS.SUBMITTED) throw ApiError.conflict("Only a submitted report can be reviewed");

  const now = new Date();
  const { updated, remaining } = await prisma.$transaction(async (tx) => {
    const report = await tx.progressReport.update({
      where: { id },
      data: { status: decision, reviewedById: actingUser.id, reviewedAt: now, supervisorRemarks: remarks ?? null },
      include: REPORT_INCLUDE,
    });

    let remainingCount = null;
    if (decision === REPORT_STATUS.APPROVED) {
      // Start the next report cycle from sessions logged after this report.
      remainingCount = await tx.therapySession.count({
        where: { caseId: existing.caseId, deletedAt: null, status: "COMPLETED", sessionNumber: { gt: existing.toSession } },
      });
      await tx.case.update({ where: { id: existing.caseId }, data: { sessionsSinceLastReport: remainingCount, lastReportAt: now } });
    }

    if (remarks?.trim()) {
      await tx.supervisorFeedback.create({
        data: {
          instituteId,
          caseId: existing.caseId,
          therapistId: existing.case.therapistId,
          supervisorId: actingUser.id,
          entityType: "REPORT",
          entityId: id,
          comment: remarks,
        },
      });
    }
    await recordAudit({
      instituteId,
      userId: actingUser.id,
      action: decision === REPORT_STATUS.APPROVED ? "APPROVE" : "RETURN",
      module: "progress_reports",
      entityType: "ProgressReport",
      entityId: id,
      oldValues: { status: existing.status },
      newValues: { status: decision, remarks },
      tx,
    });
    return { updated: report, remaining: remainingCount };
  });

  await notifyUsers({
    instituteId,
    userIds: [existing.case.therapistId],
    type: decision === REPORT_STATUS.APPROVED ? "REPORT_APPROVED" : "REPORT_RETURNED",
    title:
      decision === REPORT_STATUS.APPROVED
        ? `Progress report #${existing.reportNumber} approved — ${existing.case.caseNumber}`
        : `Progress report #${existing.reportNumber} returned — ${existing.case.caseNumber}`,
    message: remarks ?? null,
    link: `/reports/${id}`,
  });

  // Sessions logged while the report was in review may already make the next one due.
  if (remaining !== null && remaining >= (await getRules(instituteId)).reportSessionThreshold) {
    await notifyUsers({
      instituteId,
      userIds: [existing.case.therapistId, existing.case.supervisorId],
      type: "REPORT_DUE",
      title: `Progress report due — ${existing.case.caseNumber}`,
      message: `${remaining} sessions completed since the last report.`,
      link: `/cases/${existing.caseId}`,
    });
  }

  return updated;
}

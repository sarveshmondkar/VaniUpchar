import prisma from "../../config/prisma.js";
import { scopeForUser } from "../../utils/caseAccess.js";
import { THERAPIST_ROLE_CODE, SUPERVISOR_ROLE_CODE } from "../../constants/roles.js";
import {
  CASE_STATUS,
  CASE_STATUS_LIST,
  PLAN_STATUS,
  REPORT_STATUS,
  REVIEW_SLA_DAYS,
} from "../../constants/statuses.js";
import { reportDueWhere } from "../cases/case.service.js";
import { getRules } from "../institute/institute.service.js";

async function casesByStatus(where) {
  const rows = await prisma.case.groupBy({ by: ["status"], where, _count: { _all: true } });
  const out = Object.fromEntries(CASE_STATUS_LIST.map((s) => [s, 0]));
  rows.forEach((r) => {
    out[r.status] = r._count._all;
  });
  return out;
}

// One endpoint, role-specific payload.
export async function getDashboard(instituteId, user) {
  const code = user.role.code;
  const caseWhere = { instituteId, deletedAt: null, ...scopeForUser(user) };
  const inScope = { instituteId, case: { deletedAt: null, ...scopeForUser(user) } };

  const { reportSessionThreshold } = await getRules(instituteId);
  const [byStatus, reportsDue, plansAwaitingReview, reportsAwaitingReview] = await Promise.all([
    casesByStatus(caseWhere),
    prisma.case.count({ where: { ...caseWhere, ...reportDueWhere(reportSessionThreshold) } }),
    prisma.therapyPlan.count({ where: { ...inScope, status: PLAN_STATUS.SUBMITTED } }),
    prisma.progressReport.count({ where: { ...inScope, status: REPORT_STATUS.SUBMITTED } }),
  ]);

  const base = { role: code, casesByStatus: byStatus, reportsDue };

  if (code === THERAPIST_ROLE_CODE) {
    const [plansNeedingAttention, reportsReturned, rating] = await Promise.all([
      prisma.therapyPlan.count({ where: { ...inScope, status: { in: [PLAN_STATUS.DRAFT, PLAN_STATUS.CHANGES_REQUESTED] } } }),
      prisma.progressReport.count({ where: { ...inScope, status: REPORT_STATUS.RETURNED } }),
      prisma.clinicalRating.aggregate({ where: { instituteId, therapistId: user.id }, _avg: { overallScore: true }, _count: { _all: true } }),
    ]);
    return {
      ...base,
      plansNeedingAttention,
      plansAwaitingReview,
      reportsAwaitingReview,
      reportsReturned,
      myRating: { average: rating._avg.overallScore, ratedCases: rating._count._all },
    };
  }

  if (code === SUPERVISOR_ROLE_CODE) {
    return { ...base, pendingPlanReviews: plansAwaitingReview, pendingReportReviews: reportsAwaitingReview };
  }

  // Admin / coordinator
  const [totalPatients, therapists, supervisors] = await Promise.all([
    prisma.patient.count({ where: { instituteId, deletedAt: null } }),
    prisma.user.count({ where: { instituteId, isActive: true, deletedAt: null, role: { code: THERAPIST_ROLE_CODE } } }),
    prisma.user.count({ where: { instituteId, isActive: true, deletedAt: null, role: { code: SUPERVISOR_ROLE_CODE } } }),
  ]);
  return {
    ...base,
    unallocatedCases: byStatus[CASE_STATUS.REGISTERED],
    pendingPlanReviews: plansAwaitingReview,
    pendingReportReviews: reportsAwaitingReview,
    totalPatients,
    staff: { therapists, supervisors },
  };
}

// Open-case load per therapist / supervisor — helps the coordinator balance allocations.
export async function getWorkload(instituteId) {
  const open = { status: { in: [CASE_STATUS.ALLOCATED, CASE_STATUS.ACTIVE] }, deletedAt: null };
  const base = { instituteId, isActive: true, deletedAt: null };

  const [therapists, supervisors] = await Promise.all([
    prisma.user.findMany({
      where: { ...base, role: { code: THERAPIST_ROLE_CODE } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, qualification: true, _count: { select: { casesAsTherapist: { where: open } } } },
    }),
    prisma.user.findMany({
      where: { ...base, role: { code: SUPERVISOR_ROLE_CODE } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, qualification: true, _count: { select: { casesAsSupervisor: { where: open } } } },
    }),
  ]);

  return {
    therapists: therapists.map(({ _count, ...t }) => ({ ...t, openCases: _count.casesAsTherapist })),
    supervisors: supervisors.map(({ _count, ...s }) => ({ ...s, openCases: _count.casesAsSupervisor })),
  };
}

// Plans and reports waiting for supervisor review, oldest first. Supervisors see their own cases; admins see all.
export async function getReviewQueue(instituteId, user) {
  const inScope = { instituteId, status: "SUBMITTED", case: { deletedAt: null, ...scopeForUser(user) } };
  const caseSelect = { select: { id: true, caseNumber: true, patient: { select: { name: true } }, therapist: { select: { name: true } } } };
  const [plans, reports] = await Promise.all([
    prisma.therapyPlan.findMany({ where: inScope, select: { id: true, version: true, submittedAt: true, case: caseSelect } }),
    prisma.progressReport.findMany({ where: inScope, select: { id: true, reportNumber: true, submittedAt: true, case: caseSelect } }),
  ]);

  const now = Date.now();
  const item = (type, id, label, row) => {
    const waitingDays = Math.floor((now - new Date(row.submittedAt).getTime()) / 864e5);
    return {
      type,
      id,
      label,
      caseId: row.case.id,
      caseNumber: row.case.caseNumber,
      patientName: row.case.patient.name,
      therapistName: row.case.therapist?.name ?? null,
      submittedAt: row.submittedAt,
      waitingDays,
      overdue: waitingDays >= REVIEW_SLA_DAYS,
    };
  };
  return {
    slaDays: REVIEW_SLA_DAYS,
    items: [
      ...plans.map((p) => item("PLAN", p.id, `Therapy plan v${p.version}`, p)),
      ...reports.map((r) => item("REPORT", r.id, `Progress report #${r.reportNumber}`, r)),
    ].sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt)),
  };
}

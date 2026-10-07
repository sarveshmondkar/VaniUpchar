import prisma from "../../config/prisma.js";
import { scopeForUser } from "../../utils/caseAccess.js";
import { THERAPIST_ROLE_CODE, SUPERVISOR_ROLE_CODE } from "../../constants/roles.js";
import {
  CASE_STATUS,
  CASE_STATUS_LIST,
  PLAN_STATUS,
  REPORT_STATUS,
  REPORT_SESSION_THRESHOLD,
} from "../../constants/statuses.js";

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

  const [byStatus, reportsDue, plansAwaitingReview, reportsAwaitingReview] = await Promise.all([
    casesByStatus(caseWhere),
    prisma.case.count({ where: { ...caseWhere, status: CASE_STATUS.ACTIVE, sessionsSinceLastReport: { gte: REPORT_SESSION_THRESHOLD } } }),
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

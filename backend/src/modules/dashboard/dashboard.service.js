import prisma from "../../config/prisma.js";
import { scopeForUser } from "../../utils/caseAccess.js";
import { THERAPIST_ROLE_CODE, SUPERVISOR_ROLE_CODE } from "../../constants/roles.js";
import {
  CASE_STATUS,
  CASE_STATUS_LIST,
  PLAN_STATUS,
  REPORT_STATUS,
  REVIEW_SLA_DAYS,
  RATING_CRITERIA,
} from "../../constants/statuses.js";
import { reportDueWhere } from "../cases/case.service.js";
import { getRules } from "../institute/institute.service.js";
import { clinicDay } from "../appointments/appointment.service.js";

async function casesByStatus(where) {
  const rows = await prisma.case.groupBy({ by: ["status"], where, _count: { _all: true } });
  const out = Object.fromEntries(CASE_STATUS_LIST.map((s) => [s, 0]));
  rows.forEach((r) => {
    out[r.status] = r._count._all;
  });
  return out;
}

const DAY = 864e5;
const WEEKS = 8;
const MONTHS = 6;
// A moment's calendar date in clinic time, as a UTC-midnight Date (the same form session dates are stored in).
// The server runs in UTC, so "today" and "this month" must come from clinic time, not the server clock.
const clinicDate = (d) => new Date(`${clinicDay(d)}T00:00:00Z`);

// Monday of the week containing calendar date `d` (UTC-midnight form).
const weekStart = (d) => {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  return new Date(x.getTime() - ((x.getUTCDay() + 6) % 7) * DAY);
};

// Sessions per week for the last 8 weeks, split by outcome.
// shortcut: bucketed in memory; fine for clinic-sized data, move to SQL date_trunc if it grows.
async function weeklyActivity(inScope) {
  const first = new Date(weekStart(clinicDate(new Date())).getTime() - (WEEKS - 1) * 7 * DAY);
  const sessions = await prisma.therapySession.findMany({
    where: { ...inScope, deletedAt: null, sessionDate: { gte: first } },
    select: { sessionDate: true, status: true },
  });
  const weeks = Array.from({ length: WEEKS }, (_, i) => ({ weekStart: new Date(first.getTime() + i * 7 * DAY), COMPLETED: 0, MISSED: 0, CANCELLED: 0 }));
  for (const s of sessions) {
    const w = weeks[Math.floor((weekStart(s.sessionDate) - first) / (7 * DAY))];
    if (w && s.status in w) w[s.status] += 1;
  }
  return weeks;
}

// Scheduled visits in the next 7 days.
function upcomingVisits(instituteId, user) {
  const now = new Date();
  return prisma.appointment.findMany({
    where: { instituteId, status: "SCHEDULED", scheduledAt: { gte: now, lt: new Date(now.getTime() + 7 * DAY) }, case: { deletedAt: null, ...scopeForUser(user) } },
    orderBy: { scheduledAt: "asc" },
    take: 100,
    select: {
      id: true,
      scheduledAt: true,
      durationMinutes: true,
      arrivedAt: true,
      therapist: { select: { name: true } },
      case: { select: { id: true, caseNumber: true, patient: { select: { name: true } } } },
    },
  });
}

// New cases per calendar month (clinic time) for the last 6 months.
async function monthlyIntake(instituteId) {
  const now = clinicDate(new Date());
  const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTHS - 1), 1));
  // A day of margin covers cases created just after midnight clinic time (still the previous day in UTC).
  const cases = await prisma.case.findMany({ where: { instituteId, deletedAt: null, createdAt: { gte: new Date(first.getTime() - DAY) } }, select: { createdAt: true } });
  const months = Array.from({ length: MONTHS }, (_, i) => ({ month: new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + i, 1)), count: 0 }));
  for (const c of cases) {
    const created = clinicDate(c.createdAt);
    const i = (created.getUTCFullYear() - first.getUTCFullYear()) * 12 + created.getUTCMonth() - first.getUTCMonth();
    if (months[i]) months[i].count += 1;
  }
  return months;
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

  const [activity, upcoming] = await Promise.all([weeklyActivity(inScope), upcomingVisits(instituteId, user)]);
  const base = { role: code, casesByStatus: byStatus, reportsDue, reportSessionThreshold, activity, upcoming };

  if (code === THERAPIST_ROLE_CODE) {
    const [plansNeedingAttention, reportsReturned, rating] = await Promise.all([
      prisma.therapyPlan.count({ where: { ...inScope, status: { in: [PLAN_STATUS.DRAFT, PLAN_STATUS.CHANGES_REQUESTED] } } }),
      prisma.progressReport.count({ where: { ...inScope, status: REPORT_STATUS.RETURNED } }),
      prisma.clinicalRating.aggregate({
        where: { instituteId, therapistId: user.id },
        _avg: { overallScore: true, ...Object.fromEntries(RATING_CRITERIA.map((k) => [k, true])) },
        _count: { _all: true },
      }),
    ]);
    return {
      ...base,
      plansNeedingAttention,
      plansAwaitingReview,
      reportsAwaitingReview,
      reportsReturned,
      myRating: {
        average: rating._avg.overallScore,
        ratedCases: rating._count._all,
        criteria: Object.fromEntries(RATING_CRITERIA.map((k) => [k, rating._avg[k]])),
      },
    };
  }

  if (code === SUPERVISOR_ROLE_CODE) {
    // Open cases per therapist on this supervisor's cases.
    const rows = await prisma.case.groupBy({
      by: ["therapistId"],
      where: { ...caseWhere, status: { in: [CASE_STATUS.ALLOCATED, CASE_STATUS.ACTIVE] }, therapistId: { not: null } },
      _count: { _all: true },
    });
    const names = await prisma.user.findMany({ where: { id: { in: rows.map((r) => r.therapistId) } }, select: { id: true, name: true } });
    const team = rows
      .map((r) => ({ id: r.therapistId, name: names.find((n) => n.id === r.therapistId)?.name ?? "—", openCases: r._count._all }))
      .sort((a, b) => b.openCases - a.openCases);
    return { ...base, pendingPlanReviews: plansAwaitingReview, pendingReportReviews: reportsAwaitingReview, team };
  }

  // Admin / coordinator
  const [totalPatients, therapists, supervisors, intake] = await Promise.all([
    prisma.patient.count({ where: { instituteId, deletedAt: null } }),
    prisma.user.count({ where: { instituteId, isActive: true, deletedAt: null, role: { code: THERAPIST_ROLE_CODE } } }),
    prisma.user.count({ where: { instituteId, isActive: true, deletedAt: null, role: { code: SUPERVISOR_ROLE_CODE } } }),
    monthlyIntake(instituteId),
  ]);
  return {
    ...base,
    unallocatedCases: byStatus[CASE_STATUS.REGISTERED],
    pendingPlanReviews: plansAwaitingReview,
    pendingReportReviews: reportsAwaitingReview,
    totalPatients,
    staff: { therapists, supervisors },
    intake,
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

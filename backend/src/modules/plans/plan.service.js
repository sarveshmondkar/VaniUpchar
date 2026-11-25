import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { getPagination, getSorting } from "../../utils/queryHelpers.js";
import { recordAudit } from "../../utils/auditLogger.js";
import { notifyUsers } from "../../utils/notify.js";
import { scopeForUser, findScopedCase, assertCaseTherapist, assertCaseSupervisor } from "../../utils/caseAccess.js";
import { CASE_STATUS, PLAN_STATUS, OPEN_PLAN_STATUSES } from "../../constants/statuses.js";

const PLAN_INCLUDE = {
  goals: { orderBy: { order: "asc" }, include: { activities: { orderBy: { order: "asc" } } } },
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

function goalsCreateInput(goals) {
  return goals.map((g, gi) => ({
    goalType: g.goalType,
    description: g.description,
    targetDate: g.targetDate,
    baselinePercent: g.baselinePercent,
    targetPercent: g.targetPercent,
    measurementMethod: g.measurementMethod,
    cueLevel: g.cueLevel,
    order: gi,
    activities: {
      create: g.activities.map((a, ai) => ({
        title: a.title,
        description: a.description,
        frequency: a.frequency,
        order: ai,
      })),
    },
  }));
}

async function findScopedPlan(instituteId, user, id) {
  const plan = await prisma.therapyPlan.findFirst({
    where: { id, instituteId, case: { deletedAt: null, ...scopeForUser(user) } },
    include: PLAN_INCLUDE,
  });
  if (!plan) throw ApiError.notFound("Therapy plan not found");
  return plan;
}

export async function listPlans(instituteId, user, query) {
  const { page, pageSize, skip, take } = getPagination(query);
  const orderBy = getSorting(query, ["createdAt", "submittedAt", "version", "status"]);

  const where = {
    instituteId,
    case: { deletedAt: null, ...scopeForUser(user) },
    ...(query.caseId ? { caseId: query.caseId } : {}),
    ...(query.status ? { status: query.status } : {}),
  };

  const [items, totalItems] = await Promise.all([
    prisma.therapyPlan.findMany({
      where,
      orderBy,
      skip,
      take,
      include: {
        case: { select: { id: true, caseNumber: true, patient: { select: { id: true, name: true } } } },
        createdBy: { select: { id: true, name: true } },
        _count: { select: { goals: true } },
      },
    }),
    prisma.therapyPlan.count({ where }),
  ]);

  return { items, page, pageSize, totalItems };
}

export async function getPlan(instituteId, user, id) {
  return findScopedPlan(instituteId, user, id);
}

export async function createPlan(instituteId, actingUser, { caseId, title, summary, goals }) {
  const caseRecord = await findScopedCase(instituteId, actingUser, caseId);
  assertCaseTherapist(caseRecord, actingUser);

  if (![CASE_STATUS.ALLOCATED, CASE_STATUS.ACTIVE].includes(caseRecord.status)) {
    throw ApiError.conflict("A therapy plan can only be created for an allocated, open case");
  }

  const openPlan = await prisma.therapyPlan.findFirst({
    where: { caseId, status: { in: OPEN_PLAN_STATUSES } },
  });
  if (openPlan) throw ApiError.conflict("This case already has a plan that is still in draft or under review");

  const created = await prisma.$transaction(async (tx) => {
    const { _max } = await tx.therapyPlan.aggregate({ where: { caseId }, _max: { version: true } });
    return tx.therapyPlan.create({
      data: {
        instituteId,
        caseId,
        version: (_max.version ?? 0) + 1,
        title,
        summary,
        createdById: actingUser.id,
        goals: { create: goalsCreateInput(goals) },
      },
      include: PLAN_INCLUDE,
    });
  });

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "CREATE",
    module: "therapy_plans",
    entityType: "TherapyPlan",
    entityId: created.id,
    newValues: { caseId, version: created.version },
  });

  return created;
}

export async function updatePlan(instituteId, actingUser, id, payload) {
  const existing = await findScopedPlan(instituteId, actingUser, id);
  assertCaseTherapist(existing.case, actingUser);

  if (![PLAN_STATUS.DRAFT, PLAN_STATUS.CHANGES_REQUESTED].includes(existing.status)) {
    throw ApiError.conflict("Only a draft plan or one returned for changes can be edited");
  }

  const { goals, ...fields } = payload;
  const updated = await prisma.therapyPlan.update({
    where: { id },
    data: {
      ...fields,
      ...(goals ? { goals: { deleteMany: {}, create: goalsCreateInput(goals) } } : {}),
    },
    include: PLAN_INCLUDE,
  });

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "UPDATE",
    module: "therapy_plans",
    entityType: "TherapyPlan",
    entityId: id,
    newValues: { ...fields, goalsReplaced: !!goals },
  });

  return updated;
}

export async function submitPlan(instituteId, actingUser, id) {
  const existing = await findScopedPlan(instituteId, actingUser, id);
  assertCaseTherapist(existing.case, actingUser);

  if (![PLAN_STATUS.DRAFT, PLAN_STATUS.CHANGES_REQUESTED].includes(existing.status)) {
    throw ApiError.conflict("Only a draft plan or one returned for changes can be submitted");
  }
  if (!existing.goals.length) throw ApiError.badRequest("Add at least one goal before submitting");
  if (!existing.case.supervisorId) throw ApiError.conflict("This case has no supervisor allocated");

  const updated = await prisma.therapyPlan.update({
    where: { id },
    data: {
      status: PLAN_STATUS.SUBMITTED,
      submittedAt: new Date(),
      // The previous review is superseded; it stays on record as SupervisorFeedback.
      reviewedById: null,
      reviewedAt: null,
      supervisorRemarks: null,
    },
    include: PLAN_INCLUDE,
  });

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "SUBMIT",
    module: "therapy_plans",
    entityType: "TherapyPlan",
    entityId: id,
  });

  await notifyUsers({
    instituteId,
    userIds: [existing.case.supervisorId],
    type: "PLAN_SUBMITTED",
    title: `Therapy plan v${existing.version} submitted for review — ${existing.case.caseNumber}`,
    message: `Patient: ${existing.case.patient.name}`,
    link: `/plans/${id}`,
  });

  return updated;
}

export async function reviewPlan(instituteId, actingUser, id, { decision, remarks }) {
  const existing = await findScopedPlan(instituteId, actingUser, id);
  assertCaseSupervisor(existing.case, actingUser);

  if (existing.status !== PLAN_STATUS.SUBMITTED) {
    throw ApiError.conflict("Only a submitted plan can be reviewed");
  }

  const now = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const plan = await tx.therapyPlan.update({
      where: { id },
      data: {
        status: decision,
        reviewedById: actingUser.id,
        reviewedAt: now,
        supervisorRemarks: remarks ?? null,
      },
      include: PLAN_INCLUDE,
    });

    // Approval of the first plan starts regular therapy sessions.
    if (decision === PLAN_STATUS.APPROVED && existing.case.status === CASE_STATUS.ALLOCATED) {
      await tx.case.update({ where: { id: existing.caseId }, data: { status: CASE_STATUS.ACTIVE } });
    }

    if (remarks?.trim()) {
      await tx.supervisorFeedback.create({
        data: {
          instituteId,
          caseId: existing.caseId,
          therapistId: existing.case.therapistId,
          supervisorId: actingUser.id,
          entityType: "PLAN",
          entityId: id,
          comment: remarks,
        },
      });
    }

    await recordAudit({
      instituteId,
      userId: actingUser.id,
      action: decision === PLAN_STATUS.APPROVED ? "APPROVE" : "RETURN",
      module: "therapy_plans",
      entityType: "TherapyPlan",
      entityId: id,
      oldValues: { status: existing.status },
      newValues: { status: decision, remarks },
      tx,
    });

    return plan;
  });

  await notifyUsers({
    instituteId,
    userIds: [existing.case.therapistId],
    type: decision === PLAN_STATUS.APPROVED ? "PLAN_APPROVED" : "PLAN_CHANGES_REQUESTED",
    title:
      decision === PLAN_STATUS.APPROVED
        ? `Therapy plan v${existing.version} approved — ${existing.case.caseNumber}`
        : `Changes requested on therapy plan v${existing.version} — ${existing.case.caseNumber}`,
    message: remarks ?? null,
    link: `/plans/${id}`,
  });

  return updated;
}

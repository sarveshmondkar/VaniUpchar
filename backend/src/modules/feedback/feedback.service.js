import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { getPagination } from "../../utils/queryHelpers.js";
import { recordAudit } from "../../utils/auditLogger.js";
import { notifyUsers } from "../../utils/notify.js";
import { scopeForUser, findScopedCase, assertCaseSupervisor } from "../../utils/caseAccess.js";

const ENTITY_MODEL = { PLAN: "therapyPlan", REPORT: "progressReport", SESSION: "therapySession" };

export async function listFeedback(instituteId, user, query) {
  const { page, pageSize, skip, take } = getPagination(query);

  const where = {
    instituteId,
    case: { deletedAt: null, ...scopeForUser(user) },
    ...(query.caseId ? { caseId: query.caseId } : {}),
    ...(query.therapistId ? { therapistId: query.therapistId } : {}),
    ...(query.entityType ? { entityType: query.entityType } : {}),
  };

  const [items, totalItems] = await Promise.all([
    prisma.supervisorFeedback.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      include: {
        supervisor: { select: { id: true, name: true } },
        therapist: { select: { id: true, name: true } },
        case: { select: { id: true, caseNumber: true } },
      },
    }),
    prisma.supervisorFeedback.count({ where }),
  ]);

  return { items, page, pageSize, totalItems };
}

export async function createFeedback(instituteId, actingUser, { caseId, entityType, entityId, comment }) {
  const caseRecord = await findScopedCase(instituteId, actingUser, caseId);
  assertCaseSupervisor(caseRecord, actingUser);
  if (!caseRecord.therapistId) throw ApiError.conflict("This case has no therapist allocated yet");

  // Make sure the referenced plan / report / session really belongs to this case.
  if (entityType !== "GENERAL") {
    const found = await prisma[ENTITY_MODEL[entityType]].findFirst({ where: { id: entityId, caseId } });
    if (!found) throw ApiError.badRequest(`${entityType.toLowerCase()} not found on this case`);
  }

  const created = await prisma.supervisorFeedback.create({
    data: {
      instituteId,
      caseId,
      therapistId: caseRecord.therapistId,
      supervisorId: actingUser.id,
      entityType,
      entityId: entityId ?? null,
      comment,
    },
  });

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "CREATE",
    module: "feedback",
    entityType: "SupervisorFeedback",
    entityId: created.id,
    newValues: { caseId, entityType, entityId },
  });

  await notifyUsers({
    instituteId,
    userIds: [caseRecord.therapistId],
    type: "FEEDBACK_RECEIVED",
    title: `New supervisor feedback — ${caseRecord.caseNumber}`,
    message: comment.length > 140 ? `${comment.slice(0, 137)}...` : comment,
    link: `/cases/${caseId}`,
  });

  return created;
}

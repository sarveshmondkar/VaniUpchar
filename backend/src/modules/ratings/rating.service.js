import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { getPagination } from "../../utils/queryHelpers.js";
import { recordAudit } from "../../utils/auditLogger.js";
import { notifyUsers } from "../../utils/notify.js";
import { findScopedCase, assertCaseSupervisor } from "../../utils/caseAccess.js";
import { THERAPIST_ROLE_CODE, SUPERVISOR_ROLE_CODE } from "../../constants/roles.js";

import { RATING_CRITERIA } from "../../constants/statuses.js";
import { getRules } from "../institute/institute.service.js";

// Therapists see ratings about them, supervisors the ratings they gave.
function ratingScope(user) {
  const code = user.role?.code;
  if (code === THERAPIST_ROLE_CODE) return { therapistId: user.id };
  if (code === SUPERVISOR_ROLE_CODE) return { supervisorId: user.id };
  return {};
}

export async function listRatings(instituteId, user, query) {
  const { page, pageSize, skip, take } = getPagination(query);

  const where = {
    instituteId,
    ...ratingScope(user),
    ...(query.caseId ? { caseId: query.caseId } : {}),
    ...(query.therapistId ? { therapistId: query.therapistId } : {}),
  };

  const [items, totalItems] = await Promise.all([
    prisma.clinicalRating.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip,
      take,
      include: {
        case: { select: { id: true, caseNumber: true } },
        therapist: { select: { id: true, name: true } },
        supervisor: { select: { id: true, name: true } },
      },
    }),
    prisma.clinicalRating.count({ where }),
  ]);

  return { items, page, pageSize, totalItems };
}

// Rates the therapist currently allocated to the case. Re-rating the same
// case + therapist updates the existing rating.
export async function rateCase(instituteId, actingUser, { caseId, remarks, ...scores }) {
  const caseRecord = await findScopedCase(instituteId, actingUser, caseId);
  assertCaseSupervisor(caseRecord, actingUser);

  if (!caseRecord.therapistId) throw ApiError.conflict("This case has no therapist allocated yet");
  if (caseRecord.sessionsCompleted < 1) throw ApiError.conflict("A therapist can be rated only after at least one session has been logged");

  // Weighted average using the institute's criterion weights.
  const { ratingWeights } = await getRules(instituteId);
  const totalWeight = RATING_CRITERIA.reduce((sum, f) => sum + ratingWeights[f], 0);
  const overallScore = Math.round((RATING_CRITERIA.reduce((sum, f) => sum + scores[f] * ratingWeights[f], 0) / totalWeight) * 100) / 100;

  const rating = await prisma.clinicalRating.upsert({
    where: { caseId_therapistId: { caseId, therapistId: caseRecord.therapistId } },
    create: { instituteId, caseId, therapistId: caseRecord.therapistId, supervisorId: actingUser.id, ...scores, overallScore, remarks },
    update: { supervisorId: actingUser.id, ...scores, overallScore, remarks },
  });

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "RATE",
    module: "ratings",
    entityType: "ClinicalRating",
    entityId: rating.id,
    newValues: { caseId, ...scores, overallScore },
  });

  await notifyUsers({
    instituteId,
    userIds: [caseRecord.therapistId],
    type: "RATING_GIVEN",
    title: `Clinical rating received — ${caseRecord.caseNumber}`,
    message: `Overall: ${overallScore} / 5`,
    link: `/cases/${caseId}`,
  });

  return rating;
}

export async function therapistSummary(instituteId, user, therapistId) {
  if (user.role?.code === THERAPIST_ROLE_CODE && user.id !== therapistId) {
    throw ApiError.forbidden("You can only view your own rating summary");
  }

  const therapist = await prisma.user.findFirst({
    where: { id: therapistId, instituteId, deletedAt: null, role: { code: THERAPIST_ROLE_CODE } },
    select: { id: true, name: true, qualification: true },
  });
  if (!therapist) throw ApiError.notFound("Therapist not found");

  const agg = await prisma.clinicalRating.aggregate({
    where: { instituteId, therapistId },
    _count: { _all: true },
    _avg: {
      planningScore: true,
      sessionHandlingScore: true,
      documentationScore: true,
      patientRapportScore: true,
      professionalismScore: true,
      overallScore: true,
    },
  });

  return { therapist, ratedCases: agg._count._all, averages: agg._avg };
}

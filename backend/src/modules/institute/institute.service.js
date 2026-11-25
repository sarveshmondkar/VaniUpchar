import prisma from "../../config/prisma.js";
import { recordAudit } from "../../utils/auditLogger.js";
import { RATING_CRITERIA } from "../../constants/statuses.js";

// The institute's report and rating rules, with a weight for every criterion (missing ones weigh 1).
export async function getRules(instituteId) {
  const institute = await prisma.institute.findUnique({
    where: { id: instituteId },
    select: { reportSessionThreshold: true, ratingWeights: true },
  });
  return {
    reportSessionThreshold: institute.reportSessionThreshold,
    ratingWeights: Object.fromEntries(RATING_CRITERIA.map((k) => [k, institute.ratingWeights?.[k] ?? 1])),
  };
}

export async function updateRules(instituteId, actingUser, payload) {
  const before = await getRules(instituteId);
  await prisma.$transaction(async (tx) => {
    await tx.institute.update({ where: { id: instituteId }, data: payload });
    await recordAudit({
      instituteId,
      userId: actingUser.id,
      action: "UPDATE",
      module: "institute",
      entityType: "Institute",
      entityId: instituteId,
      oldValues: before,
      newValues: payload,
      tx,
    });
  });
  return getRules(instituteId);
}

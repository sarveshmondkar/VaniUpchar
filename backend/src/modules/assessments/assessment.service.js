import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { recordAudit } from "../../utils/auditLogger.js";
import { findScopedCase, assertCaseTherapist } from "../../utils/caseAccess.js";
import { CLOSED_CASE_STATUSES } from "../../constants/statuses.js";

const INCLUDE = { assessedBy: { select: { id: true, name: true, qualification: true } } };

// Newest first; the first one is what plans are written against.
export async function listAssessments(instituteId, user, caseId) {
  await findScopedCase(instituteId, user, caseId);
  return prisma.caseAssessment.findMany({ where: { instituteId, caseId }, orderBy: { assessedAt: "desc" }, include: INCLUDE });
}

// The case's therapist records assessments while the case is open.
async function openCaseForTherapist(instituteId, user, caseId) {
  const caseRecord = await findScopedCase(instituteId, user, caseId);
  assertCaseTherapist(caseRecord, user);
  if (CLOSED_CASE_STATUSES.includes(caseRecord.status)) throw ApiError.conflict("This case is closed");
  return caseRecord;
}

export async function createAssessment(instituteId, user, caseId, payload) {
  await openCaseForTherapist(instituteId, user, caseId);
  const created = await prisma.caseAssessment.create({ data: { instituteId, caseId, assessedById: user.id, ...payload }, include: INCLUDE });
  await recordAudit({ instituteId, userId: user.id, action: "CREATE", module: "cases", entityType: "CaseAssessment", entityId: created.id, newValues: { caseId, kind: created.kind } });
  return created;
}

// Corrections by the person who wrote it.
export async function updateAssessment(instituteId, user, caseId, id, payload) {
  await openCaseForTherapist(instituteId, user, caseId);
  const existing = await prisma.caseAssessment.findFirst({ where: { id, caseId, instituteId } });
  if (!existing) throw ApiError.notFound("Assessment not found");
  if (existing.assessedById !== user.id) throw ApiError.forbidden("Only the therapist who wrote this assessment can edit it");
  const updated = await prisma.caseAssessment.update({ where: { id }, data: payload, include: INCLUDE });
  await recordAudit({ instituteId, userId: user.id, action: "UPDATE", module: "cases", entityType: "CaseAssessment", entityId: id, newValues: payload });
  return updated;
}

import prisma from "../config/prisma.js";
import { ApiError } from "./ApiError.js";
import { ADMIN_ROLE_CODE, SUPERVISOR_ROLE_CODE, THERAPIST_ROLE_CODE } from "../constants/roles.js";

// Visibility rules: admins/coordinators see every case in the institute,
// a supervisor only the cases they supervise, a therapist only their own.
export function scopeForUser(user) {
  const code = user.role?.code;
  if (code === SUPERVISOR_ROLE_CODE) return { supervisorId: user.id };
  if (code === THERAPIST_ROLE_CODE) return { therapistId: user.id };
  return {};
}

export async function findScopedCase(instituteId, user, id) {
  const caseRecord = await prisma.case.findFirst({
    where: { id, instituteId, deletedAt: null, ...scopeForUser(user) },
  });
  if (!caseRecord) throw ApiError.notFound("Case not found");
  return caseRecord;
}

// Documentation (plans, sessions, reports) is written by the therapist
// currently allocated to the case.
export function assertCaseTherapist(caseRecord, user) {
  if (caseRecord.therapistId !== user.id) {
    throw ApiError.forbidden("Only the therapist allocated to this case can do this");
  }
}

// Reviews, feedback and ratings come from the case's supervisor (or an admin).
export function assertCaseSupervisor(caseRecord, user) {
  if (user.role?.code === ADMIN_ROLE_CODE) return;
  if (caseRecord.supervisorId !== user.id) {
    throw ApiError.forbidden("Only the supervisor of this case can do this");
  }
}

import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { getPagination, getSorting, buildSearchWhere, excludeSoftDeleted } from "../../utils/queryHelpers.js";
import { recordAudit } from "../../utils/auditLogger.js";
import { CLOSED_CASE_STATUSES } from "../../constants/statuses.js";
import { scopeForUser } from "../../utils/caseAccess.js";

// Therapists and supervisors only see patients with a case they work on; coordinators and admins see everyone.
function patientScope(user) {
  const scope = scopeForUser(user);
  return Object.keys(scope).length ? { cases: { some: { deletedAt: null, ...scope } } } : {};
}

export async function listPatients(instituteId, user, query) {
  const { page, pageSize, skip, take } = getPagination(query);
  const orderBy = getSorting(query, ["name", "patientCode", "createdAt"]);

  const where = excludeSoftDeleted({
    instituteId,
    ...patientScope(user),
    ...(query.gender ? { gender: query.gender } : {}),
    ...buildSearchWhere(query.search, ["name", "patientCode", "phone", "guardianName"]),
  });

  const [items, totalItems] = await Promise.all([
    prisma.patient.findMany({
      where,
      orderBy,
      skip,
      take,
      include: { _count: { select: { cases: true } } },
    }),
    prisma.patient.count({ where }),
  ]);

  return { items, page, pageSize, totalItems };
}

// `req` (optional) adds the IP address to the access log entry.
export async function getPatient(instituteId, user, id, req) {
  const patient = await prisma.patient.findFirst({
    where: { id, instituteId, deletedAt: null, ...patientScope(user) },
    include: {
      cases: {
        where: { deletedAt: null, ...scopeForUser(user) },
        orderBy: { createdAt: "desc" },
        select: { id: true, caseNumber: true, status: true, caseType: true, createdAt: true },
      },
    },
  });
  if (!patient) throw ApiError.notFound("Patient not found");
  // Who opened which patient record (access log).
  await recordAudit({ instituteId, userId: user.id, action: "VIEW", module: "patients", entityType: "Patient", entityId: id, req });
  return patient;
}

// Existing patients with the same name and a matching date of birth or phone number (or the same name, when
// neither was given). Registration stops with a warning until the user confirms it is a different person.
async function possibleDuplicates(instituteId, { name, dateOfBirth, phone, guardianPhone }) {
  const phones = [phone, guardianPhone].filter(Boolean);
  const matchers = [
    ...(dateOfBirth ? [{ dateOfBirth }] : []),
    ...(phones.length ? [{ phone: { in: phones } }, { guardianPhone: { in: phones } }] : []),
  ];
  return prisma.patient.findMany({
    where: { instituteId, deletedAt: null, name: { equals: name.trim(), mode: "insensitive" }, ...(matchers.length ? { OR: matchers } : {}) },
    select: { id: true, patientCode: true, name: true, dateOfBirth: true, phone: true, guardianName: true },
    take: 5,
  });
}

export async function createPatient(instituteId, actingUser, { confirmDuplicate, ...payload }) {
  if (!confirmDuplicate) {
    const matches = await possibleDuplicates(instituteId, payload);
    if (matches.length) throw new ApiError(409, "This patient may already be registered", { duplicates: matches });
  }

  const created = await prisma.$transaction(async (tx) => {
    // Atomic per-institute counter — safe under concurrent registrations.
    const { patientSeq } = await tx.institute.update({
      where: { id: instituteId },
      data: { patientSeq: { increment: 1 } },
      select: { patientSeq: true },
    });
    const patientCode = `PT-${String(patientSeq).padStart(4, "0")}`;

    return tx.patient.create({
      data: { instituteId, patientCode, createdById: actingUser.id, ...payload, ...(payload.consentGivenBy ? { consentRecordedAt: new Date() } : {}) },
    });
  });

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "CREATE",
    module: "patients",
    entityType: "Patient",
    entityId: created.id,
    newValues: payload,
  });

  return created;
}

export async function updatePatient(instituteId, actingUser, id, payload) {
  const existing = await prisma.patient.findFirst({ where: { id, instituteId, deletedAt: null, ...patientScope(actingUser) } });
  if (!existing) throw ApiError.notFound("Patient not found");

  // A new or changed consent gets a fresh timestamp; null withdraws it.
  const consent =
    payload.consentGivenBy === undefined || payload.consentGivenBy === existing.consentGivenBy
      ? {}
      : { consentRecordedAt: payload.consentGivenBy ? new Date() : null };
  const updated = await prisma.patient.update({ where: { id }, data: { ...payload, ...consent } });

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "UPDATE",
    module: "patients",
    entityType: "Patient",
    entityId: id,
    oldValues: existing,
    newValues: payload,
  });

  return updated;
}

export async function deletePatient(instituteId, actingUser, id) {
  const existing = await prisma.patient.findFirst({ where: { id, instituteId, deletedAt: null, ...patientScope(actingUser) } });
  if (!existing) throw ApiError.notFound("Patient not found");

  const openCases = await prisma.case.count({
    where: { patientId: id, deletedAt: null, status: { notIn: CLOSED_CASE_STATUSES } },
  });
  if (openCases > 0) throw ApiError.conflict("Patient has open cases and cannot be deleted");

  await prisma.patient.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
  await recordAudit({ instituteId, userId: actingUser.id, action: "DELETE", module: "patients", entityType: "Patient", entityId: id });
}

import bcrypt from "bcryptjs";
import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { getPagination, getSorting, buildSearchWhere } from "../../utils/queryHelpers.js";
import { recordAudit } from "../../utils/auditLogger.js";

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  avatarUrl: true,
  employeeCode: true,
  qualification: true,
  isActive: true,
  lastLogin: true,
  createdAt: true,
  role: { select: { id: true, name: true, code: true, rank: true } },
};

// Lower rank = more senior. Admin (rank 0) manages anyone; everyone else only people and roles ranked below them,
// so a role given staff permissions can't create, promote, deactivate or reset an Admin (same rule as roles.service).
function assertOutranks(actingUser, rank) {
  if (actingUser.role?.rank === 0) return;
  if (rank <= actingUser.role?.rank) throw ApiError.forbidden("You can only manage staff ranked below your own role");
}

// The staff member being changed, with their role rank for the check above.
async function findManagedUser(instituteId, actingUser, id) {
  const existing = await prisma.user.findFirst({ where: { id, instituteId, deletedAt: null }, include: { role: { select: { rank: true } } } });
  if (!existing) throw ApiError.notFound("User not found");
  if (id !== actingUser.id) assertOutranks(actingUser, existing.role.rank);
  return existing;
}

export async function listUsers(instituteId, query) {
  const { page, pageSize, skip, take } = getPagination(query);
  const orderBy = getSorting(query, ["name", "email", "createdAt", "lastLogin"]);

  const where = {
    instituteId,
    deletedAt: null,
    ...(query.roleId ? { roleId: query.roleId } : {}),
    ...(query.roleCode ? { role: { code: query.roleCode } } : {}),
    ...(query.isActive ? { isActive: query.isActive === "true" } : {}),
    ...buildSearchWhere(query.search, ["name", "email", "employeeCode"]),
  };

  const [items, totalItems] = await Promise.all([
    prisma.user.findMany({ where, select: USER_SELECT, orderBy, skip, take }),
    prisma.user.count({ where }),
  ]);

  return { items, page, pageSize, totalItems };
}

export async function getUser(instituteId, id) {
  const user = await prisma.user.findFirst({ where: { id, instituteId, deletedAt: null }, select: USER_SELECT });
  if (!user) throw ApiError.notFound("User not found");
  return user;
}

export async function createUser(instituteId, actingUser, payload) {
  const existing = await prisma.user.findUnique({ where: { email: payload.email } });
  if (existing) throw ApiError.conflict("A user with this email already exists");

  const role = await prisma.role.findFirst({ where: { id: payload.roleId, instituteId, isActive: true } });
  if (!role) throw ApiError.badRequest("Invalid role for this institute");
  assertOutranks(actingUser, role.rank);

  const { password, ...rest } = payload;
  const created = await prisma.user.create({
    // The admin entered this address, so it counts as verified; the person sets their own password at first sign-in.
    data: { instituteId, ...rest, password: await bcrypt.hash(password, 10), mustChangePassword: true, emailVerifiedAt: new Date() },
    select: USER_SELECT,
  });

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "CREATE",
    module: "users",
    entityType: "User",
    entityId: created.id,
    newValues: { ...rest },
  });

  return created;
}

export async function updateUser(instituteId, actingUser, id, payload) {
  const existing = await findManagedUser(instituteId, actingUser, id);

  if (id === actingUser.id && (payload.isActive === false || payload.roleId)) {
    throw ApiError.badRequest("You cannot deactivate or change the role of your own account");
  }

  if (payload.roleId) {
    const role = await prisma.role.findFirst({ where: { id: payload.roleId, instituteId, isActive: true } });
    if (!role) throw ApiError.badRequest("Invalid role for this institute");
    assertOutranks(actingUser, role.rank);
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...payload,
      // Deactivated users are signed out everywhere.
      ...(payload.isActive === false ? { refreshTokenHash: null } : {}),
    },
    select: USER_SELECT,
  });

  await recordAudit({
    instituteId,
    userId: actingUser.id,
    action: "UPDATE",
    module: "users",
    entityType: "User",
    entityId: id,
    oldValues: { name: existing.name, roleId: existing.roleId, isActive: existing.isActive },
    newValues: payload,
  });

  return updated;
}

export async function deactivateUser(instituteId, actingUser, id) {
  if (id === actingUser.id) throw ApiError.badRequest("You cannot deactivate your own account");

  await findManagedUser(instituteId, actingUser, id);

  await prisma.user.update({ where: { id }, data: { isActive: false, refreshTokenHash: null } });
  await recordAudit({ instituteId, userId: actingUser.id, action: "DELETE", module: "users", entityType: "User", entityId: id });
}

// Sets a new temporary password for a staff member who is locked out, and signs them out everywhere.
export async function resetPassword(instituteId, actingUser, id, { password }) {
  if (id === actingUser.id) throw ApiError.badRequest("Change your own password from My Profile");
  await findManagedUser(instituteId, actingUser, id);

  await prisma.user.update({ where: { id }, data: { password: await bcrypt.hash(password, 10), refreshTokenHash: null, mustChangePassword: true } });
  await recordAudit({ instituteId, userId: actingUser.id, action: "UPDATE", module: "users", entityType: "User", entityId: id, newValues: { passwordReset: true } });
}

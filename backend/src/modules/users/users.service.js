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

  const { password, ...rest } = payload;
  const created = await prisma.user.create({
    data: { instituteId, ...rest, password: await bcrypt.hash(password, 10) },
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
  const existing = await prisma.user.findFirst({ where: { id, instituteId, deletedAt: null } });
  if (!existing) throw ApiError.notFound("User not found");

  if (id === actingUser.id && (payload.isActive === false || payload.roleId)) {
    throw ApiError.badRequest("You cannot deactivate or change the role of your own account");
  }

  if (payload.roleId) {
    const role = await prisma.role.findFirst({ where: { id: payload.roleId, instituteId, isActive: true } });
    if (!role) throw ApiError.badRequest("Invalid role for this institute");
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

  const existing = await prisma.user.findFirst({ where: { id, instituteId, deletedAt: null } });
  if (!existing) throw ApiError.notFound("User not found");

  await prisma.user.update({ where: { id }, data: { isActive: false, refreshTokenHash: null } });
  await recordAudit({ instituteId, userId: actingUser.id, action: "DELETE", module: "users", entityType: "User", entityId: id });
}

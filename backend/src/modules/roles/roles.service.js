import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { MODULE_LIST } from "../../constants/modules.js";
import { ADMIN_ROLE_CODE } from "../../constants/roles.js";
import { recordAudit } from "../../utils/auditLogger.js";

const ROLE_INCLUDE = { permissions: true, _count: { select: { users: { where: { deletedAt: null } } } } };

// Modules a brand-new custom role can view until an admin configures it.
// Sensitive modules stay off by default.
const SENSITIVE_MODULES = ["users", "roles", "audit"];

export async function listRoles(instituteId) {
  return prisma.role.findMany({
    where: { instituteId, isActive: true },
    include: ROLE_INCLUDE,
    orderBy: [{ rank: "asc" }, { name: "asc" }],
  });
}

export async function getRole(instituteId, id) {
  const role = await prisma.role.findFirst({ where: { id, instituteId }, include: ROLE_INCLUDE });
  if (!role) throw ApiError.notFound("Role not found");
  return role;
}

// Lower rank = higher privilege. Admin (rank 0) may manage anything; everyone else
// only roles strictly below their own.
function assertCanManageRole(actingUser, targetRole) {
  if (actingUser.role?.rank === 0) return;
  if (targetRole.rank <= actingUser.role?.rank) {
    throw ApiError.forbidden("You cannot manage a role that outranks or matches your own");
  }
}

export async function createRole(instituteId, actingUser, payload) {
  const existing = await prisma.role.findFirst({ where: { instituteId, code: payload.code } });
  if (existing) throw ApiError.conflict("A role with this code already exists");

  const rank = payload.rank ?? 100;
  if (actingUser.role?.rank !== 0 && rank <= actingUser.role?.rank) {
    throw ApiError.forbidden("A new role must rank below your own role");
  }

  const role = await prisma.$transaction(async (tx) => {
    const created = await tx.role.create({ data: { instituteId, name: payload.name, code: payload.code, rank, isSystem: false } });
    await tx.rolePermission.createMany({
      data: MODULE_LIST.map((module) => ({ roleId: created.id, module, canView: !SENSITIVE_MODULES.includes(module),
      canCreate: module === "chat" })),
    });
    return created;
  });

  await recordAudit({ instituteId, userId: actingUser.id, action: "CREATE", module: "roles", entityType: "Role", entityId: role.id, newValues: { name: payload.name, code: payload.code, rank } });
  return getRole(instituteId, role.id);
}

export async function updateRole(instituteId, actingUser, id, payload) {
  const role = await prisma.role.findFirst({ where: { id, instituteId } });
  if (!role) throw ApiError.notFound("Role not found");
  assertCanManageRole(actingUser, role);

  if (role.isSystem && (payload.rank !== undefined || payload.isActive === false)) {
    throw ApiError.forbidden("The rank of a system role cannot change and it cannot be deactivated");
  }
  if (payload.rank !== undefined && actingUser.role?.rank !== 0 && payload.rank <= actingUser.role?.rank) {
    throw ApiError.forbidden("A role must rank below your own role");
  }

  const patch = Object.fromEntries(Object.entries({ name: payload.name, rank: payload.rank, isActive: payload.isActive }).filter(([, v]) => v !== undefined));
  await prisma.role.update({ where: { id }, data: patch });
  await recordAudit({ instituteId, userId: actingUser.id, action: "UPDATE", module: "roles", entityType: "Role", entityId: id, oldValues: { name: role.name, rank: role.rank, isActive: role.isActive }, newValues: patch });
  return getRole(instituteId, id);
}

export async function deleteRole(instituteId, actingUser, id) {
  const role = await prisma.role.findFirst({ where: { id, instituteId }, include: { _count: { select: { users: { where: { deletedAt: null } } } } } });
  if (!role) throw ApiError.notFound("Role not found");
  assertCanManageRole(actingUser, role);
  if (role.isSystem) throw ApiError.forbidden("System roles cannot be deleted");
  if (role._count.users > 0) throw ApiError.conflict("Cannot delete a role that still has users assigned");

  await prisma.role.update({ where: { id }, data: { isActive: false } });
  await recordAudit({ instituteId, userId: actingUser.id, action: "DELETE", module: "roles", entityType: "Role", entityId: id, oldValues: { name: role.name, code: role.code } });
}

// Bulk-replace the CRUD matrix of a role (the "configurable RBAC" screen).
export async function updateRolePermissions(instituteId, actingUser, roleId, { permissions }) {
  const role = await prisma.role.findFirst({ where: { id: roleId, instituteId } });
  if (!role) throw ApiError.notFound("Role not found");
  if (role.code === ADMIN_ROLE_CODE) throw ApiError.forbidden("Admin permissions cannot be restricted");
  assertCanManageRole(actingUser, role);

  const actorIsAdmin = actingUser.role?.rank === 0;
  const actorPerms = new Map((actingUser.role?.permissions || []).map((p) => [p.module, p]));

  // create / edit / delete imply view.
  const rows = permissions.map((p) => ({ ...p, canView: p.canView || p.canCreate || p.canEdit || p.canDelete }));

  // Nobody can grant more than they hold themselves (no privilege escalation).
  if (!actorIsAdmin) {
    for (const p of rows) {
      const mine = actorPerms.get(p.module);
      const lacks = [
        p.canView && !mine?.canView && "view",
        p.canCreate && !mine?.canCreate && "create",
        p.canEdit && !mine?.canEdit && "edit",
        p.canDelete && !mine?.canDelete && "delete",
      ].filter(Boolean);
      if (lacks.length) throw ApiError.forbidden(`You cannot grant '${lacks.join("', '")}' on '${p.module}' because you do not have it yourself`);
    }
  }

  await prisma.$transaction(
    rows.map((p) =>
      prisma.rolePermission.upsert({
        where: { roleId_module: { roleId, module: p.module } },
        update: { canView: p.canView, canCreate: p.canCreate, canEdit: p.canEdit, canDelete: p.canDelete },
        create: { roleId, module: p.module, canView: p.canView, canCreate: p.canCreate, canEdit: p.canEdit, canDelete: p.canDelete },
      })
    )
  );

  await recordAudit({ instituteId, userId: actingUser.id, action: "UPDATE", module: "roles", entityType: "RolePermission", entityId: roleId, newValues: rows });
  return getRole(instituteId, roleId);
}
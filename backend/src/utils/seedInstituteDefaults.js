import { SYSTEM_ROLES } from "../constants/roles.js";
import { defaultPermissionsForRole } from "../constants/modules.js";
import { seedInstituteContent } from "./seedMasters.js";

// Called once when an institute is created (during signup). Seeds the four
// system roles with their default RBAC permission matrix.
export async function seedInstituteDefaults(tx, instituteId) {
  const roleRecords = {};

  for (const roleDef of SYSTEM_ROLES) {
    const role = await tx.role.create({
      data: {
        instituteId,
        name: roleDef.name,
        code: roleDef.code,
        rank: roleDef.rank,
        isSystem: roleDef.isSystem,
      },
    });
    roleRecords[roleDef.code] = role;

    const permissions = defaultPermissionsForRole(roleDef.code);
    await tx.rolePermission.createMany({
      data: permissions.map((p) => ({ roleId: role.id, ...p })),
    });
  }

  await seedInstituteContent(tx, instituteId);

  return roleRecords;
}
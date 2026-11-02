import prisma from "../config/prisma.js";
import { MODULE_LIST, defaultPermissionsForRole } from "../constants/modules.js";
import { seedInstituteContent } from "./seedMasters.js";

// Runs at boot so databases created before a feature shipped pick up its
// permission rows, default masters and standard templates. Idempotent; never
// overwrites edits. Also removes the old upper-case module rows
// ('MASTERS', 'REPORT_TEMPLATES') that an earlier version created.
export async function syncDefaults() {
  await prisma.rolePermission.deleteMany({ where: { module: { in: ["MASTERS", "REPORT_TEMPLATES"] } } });

  const roles = await prisma.role.findMany({
    where: { isSystem: true },
    select: { id: true, code: true, permissions: { select: { module: true } } },
  });
  for (const role of roles) {
    const have = new Set(role.permissions.map((p) => p.module));
    const missing = defaultPermissionsForRole(role.code).filter((p) => MODULE_LIST.includes(p.module) && !have.has(p.module));
    if (missing.length) await prisma.rolePermission.createMany({ data: missing.map((p) => ({ roleId: role.id, ...p })), skipDuplicates: true });
  }

  const institutes = await prisma.institute.findMany({ where: { deletedAt: null }, select: { id: true } });
  for (const i of institutes) await seedInstituteContent(prisma, i.id);
}
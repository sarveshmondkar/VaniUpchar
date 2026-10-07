import prisma from "../../config/prisma.js";

// Read-only for now: roles are the four system roles seeded per institute.
export async function listRoles(instituteId) {
  return prisma.role.findMany({
    where: { instituteId, isActive: true },
    orderBy: { rank: "asc" },
    select: { id: true, name: true, code: true, rank: true, isSystem: true },
  });
}

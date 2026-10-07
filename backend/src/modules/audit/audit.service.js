import prisma from "../../config/prisma.js";
import { getPagination } from "../../utils/queryHelpers.js";

export async function listAuditLogs(instituteId, query) {
  const { page, pageSize, skip, take } = getPagination(query);

  const where = {
    instituteId,
    ...(query.module ? { module: query.module } : {}),
    ...(query.action ? { action: query.action } : {}),
    ...(query.userId ? { userId: query.userId } : {}),
    ...(query.entityType ? { entityType: query.entityType } : {}),
    ...(query.entityId ? { entityId: query.entityId } : {}),
    ...(query.from || query.to
      ? { createdAt: { ...(query.from ? { gte: query.from } : {}), ...(query.to ? { lte: query.to } : {}) } }
      : {}),
  };

  const [items, totalItems] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      include: { user: { select: { id: true, name: true, email: true } } },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return { items, page, pageSize, totalItems };
}

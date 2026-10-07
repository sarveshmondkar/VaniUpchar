import prisma from "../config/prisma.js";

// Fire-and-forget audit trail writer. Never throws — a failed audit write
// should not break the primary business operation.
export async function recordAudit({
  instituteId,
  userId = null,
  action,
  module,
  entityType = null,
  entityId = null,
  oldValues = null,
  newValues = null,
  req = null,
}) {
  try {
    await prisma.auditLog.create({
      data: {
        instituteId,
        userId,
        action,
        module,
        entityType,
        entityId,
        oldValuesJson: oldValues ? JSON.stringify(oldValues) : null,
        newValuesJson: newValues ? JSON.stringify(newValues) : null,
        ipAddress: req?.ip || req?.headers?.["x-forwarded-for"] || null,
        userAgent: req?.headers?.["user-agent"] || null,
      },
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[audit] failed to record audit log:", err.message);
  }
}

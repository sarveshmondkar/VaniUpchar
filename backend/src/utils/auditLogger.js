import prisma from "../config/prisma.js";

// Personal / secret fields never stored in the audit trail; only the fact that they changed.
const SENSITIVE_KEYS = new Set([
  "password", "refreshTokenHash", "phone", "email", "dateOfBirth",
  "guardianName", "guardianPhone", "addressLine", "notes",
]);

export function redact(values) {
  if (!values || typeof values !== "object" || Array.isArray(values)) return values;
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, SENSITIVE_KEYS.has(key) && value != null ? "[REDACTED]" : value]),
  );
}

// Writes an audit event.
// - Pass `tx` (a Prisma transaction client) for high-risk actions: the event is then written atomically with the
//   business change and a failed write rolls the whole action back.
// - Without `tx` it is best-effort: a failure is logged and the primary operation still succeeds.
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
  tx = null,
}) {
  const data = {
    instituteId,
    userId,
    action,
    module,
    entityType,
    entityId,
    oldValuesJson: oldValues ? JSON.stringify(redact(oldValues)) : null,
    newValuesJson: newValues ? JSON.stringify(redact(newValues)) : null,
    ipAddress: req?.ip || null,
    userAgent: req?.headers?.["user-agent"] || null,
  };

  if (tx) return tx.auditLog.create({ data });

  try {
    await prisma.auditLog.create({ data });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[audit] failed to record audit log:", err.message);
  }
}

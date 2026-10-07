// Shared helpers for pagination, sorting, and simple search across modules.

export function getPagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(query.pageSize, 10) || 20));
  const skip = (page - 1) * pageSize;
  return { page, pageSize, skip, take: pageSize };
}

export function getSorting(query, allowedFields = [], defaultField = "createdAt", defaultDir = "desc") {
  const field = allowedFields.includes(query.sortBy) ? query.sortBy : defaultField;
  const dir = query.sortDir === "asc" ? "asc" : query.sortDir === "desc" ? "desc" : defaultDir;
  return { [field]: dir };
}

// Builds a Prisma `OR` clause for a case-insensitive search across several string fields.
export function buildSearchWhere(searchTerm, fields = []) {
  if (!searchTerm || !fields.length) return undefined;
  return {
    OR: fields.map((field) => ({ [field]: { contains: searchTerm, mode: "insensitive" } })),
  };
}

export function excludeSoftDeleted(where = {}) {
  return { ...where, deletedAt: null };
}

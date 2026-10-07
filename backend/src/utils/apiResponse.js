// Centralized, standardized API response envelope.
export function sendSuccess(res, { statusCode = 200, message = "Success", data = null, meta = null }) {
  const body = { success: true, message, data };
  if (meta) body.meta = meta;
  return res.status(statusCode).json(body);
}

export function sendCreated(res, message = "Created successfully", data = null) {
  return sendSuccess(res, { statusCode: 201, message, data });
}

export function sendPaginated(res, { message = "Success", items, page, pageSize, totalItems, meta = {} }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  return sendSuccess(res, {
    message,
    data: items,
    meta: {
      ...meta,
      pagination: {
        page,
        pageSize,
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    },
  });
}

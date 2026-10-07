import { ApiError } from "../utils/ApiError.js";

const ACTION_FIELD = {
  view: "canView",
  create: "canCreate",
  edit: "canEdit",
  delete: "canDelete",
};

// Usage: requirePermission("cases", "edit")
export const requirePermission = (moduleName, action) => (req, res, next) => {
  if (!req.user) return next(ApiError.unauthorized());

  // Rank 0 (Admin) always passes.
  if (req.user.role?.rank === 0) return next();

  const rolePerm = req.user.role?.permissions?.find((p) => p.module === moduleName);
  const allowed = rolePerm ? !!rolePerm[ACTION_FIELD[action]] : false;

  if (!allowed) {
    return next(ApiError.forbidden(`You do not have '${action}' permission on '${moduleName}'`));
  }
  next();
};

// For actions restricted to specific roles, e.g. case allocation.
// Usage: requireRoleCode("ADMIN", "COORDINATOR")
export const requireRoleCode = (...codes) => (req, res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!codes.includes(req.user.role?.code)) {
    return next(ApiError.forbidden(`This action is restricted to: ${codes.join(", ")}`));
  }
  next();
};

export default requirePermission;

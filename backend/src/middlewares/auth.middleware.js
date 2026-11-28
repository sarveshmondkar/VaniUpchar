import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import prisma from "../config/prisma.js";

function readCookie(req, name) {
  const cookies = req.headers.cookie?.split(";") || [];
  const entry = cookies.find((cookie) => cookie.trim().startsWith(`${name}=`));
  if (!entry) return null;
  return decodeURIComponent(entry.trim().slice(name.length + 1));
}

// Verifies the HttpOnly access cookie, loads the user (with role + permissions),
// and attaches `req.user` + `req.instituteId` for downstream handlers.
const PASSWORD_CHANGE_PATHS = ["/api/auth/me", "/api/auth/change-password", "/api/auth/logout"];

export const authenticate = asyncHandler(async (req, res, next) => {
  const token = readCookie(req, env.authCookies.accessName);

  if (!token) throw ApiError.unauthorized("Missing authentication cookie");

  let payload;
  try {
    payload = jwt.verify(token, env.jwt.accessSecret);
  } catch {
    throw ApiError.unauthorized("Invalid or expired access token");
  }

  const user = await prisma.user.findFirst({
    where: { id: payload.sub, isActive: true, deletedAt: null },
    include: {
      role: { include: { permissions: true } },
      institute: true,
    },
  });

  if (!user) throw ApiError.unauthorized("User not found or inactive");
  if (!user.institute.isActive) throw ApiError.forbidden("Institute account is inactive");
  if (!user.role.isActive) throw ApiError.forbidden("Your role has been deactivated");

  // A temporary password (new account or admin reset) only lets the person see who they are and change it.
  if (user.mustChangePassword && !PASSWORD_CHANGE_PATHS.includes(req.originalUrl.split("?")[0])) {
    throw ApiError.forbidden("Change your temporary password to continue");
  }

  req.user = user;
  req.instituteId = user.instituteId;
  next();
});

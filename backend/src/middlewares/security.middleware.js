import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

// shortcut: in-memory counters reset on restart and aren't shared across instances; use a Redis store when scaling out.
const tooMany = (req, res, next) => next(new ApiError(429, "Too many attempts, please try again later"));

// Failed logins only: 10 per 15 min per IP + email, so one user can't lock out a shared clinic IP.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${req.ip}:${String(req.body?.email || "").toLowerCase()}`,
  handler: tooMany,
});

// Institute sign-ups per IP. Refresh is not limited: it needs a valid signed token, and shared clinic IPs refresh often.
export const authLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, handler: tooMany });

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// CSRF defence for cookie auth: state-changing requests from a browser must come from the frontend origin.
// Requests with neither Origin nor Referer (curl, server-to-server) carry no ambient browser cookies, so they pass.
export function verifyOrigin(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  const source = req.headers.origin || req.headers.referer;
  if (!source) return next();
  let origin;
  try {
    origin = new URL(source).origin;
  } catch {
    return next(ApiError.forbidden("Invalid request origin"));
  }
  const allowed = [new URL(env.corsOrigin).origin, `${req.protocol}://${req.get("host")}`]; // frontend + same-origin (Swagger UI)
  if (!allowed.includes(origin)) return next(ApiError.forbidden("Cross-origin request blocked"));
  next();
}

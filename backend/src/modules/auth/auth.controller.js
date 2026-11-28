import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess, sendCreated } from "../../utils/apiResponse.js";
import * as authService from "./auth.service.js";
import { env } from "../../config/env.js";
import { verifyRefreshToken } from "../../utils/tokens.js";

function readCookie(req, name) {
  const cookies = req.headers.cookie?.split(";") || [];
  const entry = cookies.find((cookie) => cookie.trim().startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.trim().slice(name.length + 1)) : null;
}

function cookieOptions(maxAge, path = "/") {
  return {
    httpOnly: true,
    secure: env.authCookies.secure,
    sameSite: env.authCookies.sameSite,
    maxAge,
    path,
  };
}

function setAuthCookies(res, { accessToken, refreshToken }) {
  res.cookie(env.authCookies.accessName, accessToken, cookieOptions(env.authCookies.accessMaxAge));
  res.cookie(env.authCookies.refreshName, refreshToken, cookieOptions(env.authCookies.refreshMaxAge, "/api/auth"));
}

function clearAuthCookies(res) {
  res.clearCookie(env.authCookies.accessName, cookieOptions(0));
  res.clearCookie(env.authCookies.refreshName, cookieOptions(0, "/api/auth"));
}

export const register = asyncHandler(async (req, res) => {
  const result = await authService.registerInstitute(req.body);
  setAuthCookies(res, result);
  sendCreated(res, "Institute and admin account created successfully", { user: result.user });
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body, req);
  setAuthCookies(res, result);
  sendSuccess(res, { message: "Logged in successfully", data: { user: result.user } });
});

export const refresh = asyncHandler(async (req, res) => {
  const refreshToken = readCookie(req, env.authCookies.refreshName);
  const result = await authService.refresh(refreshToken);
  setAuthCookies(res, result);
  sendSuccess(res, { message: "Token refreshed", data: { user: result.user } });
});

export const logout = asyncHandler(async (req, res) => {
  let userId = req.user?.id;
  if (!userId) {
    const refreshToken = readCookie(req, env.authCookies.refreshName);
    try {
      userId = verifyRefreshToken(refreshToken).sub;
    } catch {
      // The cookie is cleared below even when it is already invalid.
    }
  }
  if (userId) await authService.logout(userId);
  clearAuthCookies(res);
  sendSuccess(res, { message: "Logged out successfully" });
});

export const me = asyncHandler(async (req, res) => {
  const user = await authService.getMe(req.user.id);
  sendSuccess(res, { message: "Current user", data: user });
});

export const changePassword = asyncHandler(async (req, res) => {
  setAuthCookies(res, await authService.changePassword(req.user.id, req.body));
  sendSuccess(res, { message: "Password changed successfully" });
});

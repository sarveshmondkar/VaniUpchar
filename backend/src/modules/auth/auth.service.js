import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { v4 as uuid } from "uuid";
import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { seedInstituteDefaults } from "../../utils/seedInstituteDefaults.js";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../../utils/tokens.js";
import { recordAudit } from "../../utils/auditLogger.js";
import { ADMIN_ROLE_CODE } from "../../constants/roles.js";
import { env } from "../../config/env.js";
import { emailEnabled, sendEmail, verificationEmail, passwordResetEmail } from "../../utils/email.js";

const VERIFY_LINK_HOURS = 24;
const RESET_LINK_MINUTES = 60;
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

// A one-time link token: only its hash is stored, so a database leak can't be used to verify accounts.
function newVerifyToken() {
  const token = crypto.randomBytes(32).toString("base64url");
  return { token, data: { emailVerifyTokenHash: hashToken(token), emailVerifyExpiresAt: new Date(Date.now() + VERIFY_LINK_HOURS * 36e5) } };
}

// Sends the confirm-your-email link. Returns false (and logs why) if Resend refused, so sign-up still completes
// and the person can ask for a new link.
async function sendVerification({ email, name, instituteName }, token) {
  try {
    await sendEmail({
      to: email,
      ...verificationEmail({ name, instituteName, link: `${env.email.appUrl}/#/verify-email?token=${token}` }),
      idempotencyKey: `verify-email/${hashToken(token).slice(0, 32)}`, // one key per link sent
    });
    return true;
  } catch (err) {
    console.error("[email] verification email failed:", err.message); // eslint-disable-line no-console
    return false;
  }
}

const SAFE_USER_SELECT = {
  id: true,
  instituteId: true,
  name: true,
  email: true,
  phone: true,
  avatarUrl: true,
  employeeCode: true,
  qualification: true,
  isActive: true,
  mustChangePassword: true,
  roleId: true,
  role: { select: { id: true, name: true, code: true, rank: true, permissions: true } },
  institute: { select: { id: true, name: true } },
  createdAt: true,
};

function toAuthPayload(user, accessToken, refreshToken) {
  return { user, accessToken, refreshToken };
}

async function issueTokens(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  await prisma.user.update({
    where: { id: user.id },
    data: { refreshTokenHash: await bcrypt.hash(refreshToken, 10) },
  });
  return { accessToken, refreshToken };
}

// `skipVerification`: the demo seed creates a ready-to-use admin without sending email.
export async function registerInstitute(payload, { skipVerification = false } = {}) {
  const existing = await prisma.user.findUnique({ where: { email: payload.email } });
  if (existing) throw ApiError.conflict("A user with this email already exists");

  const slugBase = payload.instituteName.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const slug = `${slugBase || "institute"}-${uuid().slice(0, 6)}`;
  const passwordHash = await bcrypt.hash(payload.password, 10);
  // With Resend configured, the admin confirms their email before the first sign-in.
  const verify = emailEnabled() && !skipVerification ? newVerifyToken() : null;

  const result = await prisma.$transaction(async (tx) => {
    const institute = await tx.institute.create({
      data: {
        name: payload.instituteName,
        slug,
        email: payload.instituteEmail,
        phone: payload.institutePhone,
      },
    });

    const roles = await seedInstituteDefaults(tx, institute.id);

    const admin = await tx.user.create({
      data: {
        instituteId: institute.id,
        roleId: roles[ADMIN_ROLE_CODE].id,
        name: payload.adminName,
        email: payload.email,
        password: passwordHash,
        phone: payload.phone,
        ...(verify ? verify.data : { emailVerifiedAt: new Date() }),
      },
    });

    return { institute, admin };
  });

  if (verify) {
    await recordAudit({ instituteId: result.institute.id, userId: result.admin.id, action: "CREATE", module: "auth", entityType: "Institute", entityId: result.institute.id });
    const emailSent = await sendVerification({ email: payload.email, name: payload.adminName, instituteName: payload.instituteName }, verify.token);
    return { verificationRequired: true, email: payload.email, emailSent };
  }

  const user = await prisma.user.findUnique({ where: { id: result.admin.id }, select: SAFE_USER_SELECT });
  const { accessToken, refreshToken } = await issueTokens(user);

  await recordAudit({
    instituteId: result.institute.id,
    userId: user.id,
    action: "CREATE",
    module: "auth",
    entityType: "Institute",
    entityId: result.institute.id,
  });

  return toAuthPayload(user, accessToken, refreshToken);
}

export async function login({ email, password }, req) {
  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null },
    include: { role: true, institute: true },
  });
  if (!user) throw ApiError.unauthorized("Invalid email or password");
  if (!user.isActive) throw ApiError.forbidden("Your account has been deactivated");
  if (!user.institute.isActive) throw ApiError.forbidden("Institute account is inactive");

  const matches = await bcrypt.compare(password, user.password);
  if (!matches) {
    await recordAudit({ instituteId: user.instituteId, userId: user.id, action: "LOGIN_FAILED", module: "auth", req });
    throw ApiError.unauthorized("Invalid email or password");
  }
  if (!user.emailVerifiedAt) {
    throw new ApiError(403, `Confirm your email first. We sent a link to ${user.email}.`, { code: "EMAIL_NOT_VERIFIED" });
  }
  if (!user.role.isActive) throw ApiError.forbidden("Your role has been deactivated");

  const { accessToken, refreshToken } = await issueTokens(user);
  await prisma.user.update({ where: { id: user.id }, data: { lastLogin: new Date() } });

  await recordAudit({ instituteId: user.instituteId, userId: user.id, action: "LOGIN", module: "auth", req });

  const safeUser = await prisma.user.findUnique({ where: { id: user.id }, select: SAFE_USER_SELECT });
  return toAuthPayload(safeUser, accessToken, refreshToken);
}

export async function refresh(refreshToken) {
  if (!refreshToken) throw ApiError.unauthorized("Missing authentication cookie");

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw ApiError.unauthorized("Invalid or expired refresh token");
  }

  const user = await prisma.user.findFirst({
    where: { id: payload.sub, isActive: true, deletedAt: null, role: { isActive: true }, institute: { isActive: true } },
  });
  if (!user || !user.refreshTokenHash) throw ApiError.unauthorized("Session expired, please log in again");

  const matches = await bcrypt.compare(refreshToken, user.refreshTokenHash);
  if (!matches) throw ApiError.unauthorized("Session expired, please log in again");

  const tokens = await issueTokens(user);
  const safeUser = await prisma.user.findUnique({ where: { id: user.id }, select: SAFE_USER_SELECT });
  return toAuthPayload(safeUser, tokens.accessToken, tokens.refreshToken);
}

export async function logout(userId) {
  await prisma.user.update({ where: { id: userId }, data: { refreshTokenHash: null } });
}

// The link from the email; works until it expires (VERIFY_LINK_HOURS). Opening it again (a refresh, a second click,
// a mail scanner) keeps answering "confirmed" instead of "invalid link"; all it can do is confirm the same address.
export async function verifyEmail({ token }) {
  const user = await prisma.user.findUnique({ where: { emailVerifyTokenHash: hashToken(token) } });
  if (!user || user.emailVerifyExpiresAt < new Date()) throw ApiError.badRequest("This link is invalid or has expired.");
  if (!user.emailVerifiedAt) {
    await prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
    await recordAudit({ instituteId: user.instituteId, userId: user.id, action: "UPDATE", module: "auth", entityType: "User", entityId: user.id, newValues: { emailVerified: true } });
  }
  return { email: user.email };
}

// A fresh link for an account still waiting to be verified. Says nothing about whether the account exists.
export async function resendVerification({ email }) {
  if (!emailEnabled()) return;
  const user = await prisma.user.findFirst({ where: { email, deletedAt: null, isActive: true, emailVerifiedAt: null }, include: { institute: true } });
  if (!user) return;
  const verify = newVerifyToken();
  await prisma.user.update({ where: { id: user.id }, data: verify.data });
  await sendVerification({ email: user.email, name: user.name, instituteName: user.institute.name }, verify.token);
}

// "Forgot password": emails a one-hour, single-use link. Same answer whether or not the account exists.
export async function forgotPassword({ email }) {
  if (!emailEnabled()) throw new ApiError(503, "Password reset by email isn't set up here. Ask your institute admin to reset your password.");
  const user = await prisma.user.findFirst({ where: { email, deletedAt: null, isActive: true } });
  if (!user) return;
  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  await prisma.user.update({ where: { id: user.id }, data: { passwordResetTokenHash: tokenHash, passwordResetExpiresAt: new Date(Date.now() + RESET_LINK_MINUTES * 60000) } });
  try {
    await sendEmail({
      to: user.email,
      ...passwordResetEmail({ name: user.name, link: `${env.email.appUrl}/#/reset-password?token=${token}` }),
      idempotencyKey: `password-reset/${tokenHash.slice(0, 32)}`, // one key per reset attempt
    });
  } catch (err) {
    console.error("[email] password reset email failed:", err.message); // eslint-disable-line no-console
    throw new ApiError(502, "We couldn't send the reset email just now. Try again in a few minutes.");
  }
  await recordAudit({ instituteId: user.instituteId, userId: user.id, action: "UPDATE", module: "auth", entityType: "User", entityId: user.id, newValues: { passwordResetRequested: true } });
}

// Sets the new password from the emailed link and signs the person out everywhere. The link also proves they
// own the address, so an unconfirmed email counts as confirmed.
export async function resetPassword({ token, password }) {
  const user = await prisma.user.findUnique({ where: { passwordResetTokenHash: hashToken(token) } });
  if (!user || user.passwordResetExpiresAt < new Date() || !user.isActive || user.deletedAt) {
    throw ApiError.badRequest("This reset link is invalid or has expired.");
  }
  await prisma.user.update({
    where: { id: user.id },
    data: {
      password: await bcrypt.hash(password, 10),
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
      refreshTokenHash: null,
      mustChangePassword: false,
      ...(user.emailVerifiedAt ? {} : { emailVerifiedAt: new Date() }),
    },
  });
  await recordAudit({ instituteId: user.instituteId, userId: user.id, action: "UPDATE", module: "auth", entityType: "User", entityId: user.id, newValues: { passwordReset: true } });
  return { email: user.email };
}

export async function getMe(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: SAFE_USER_SELECT });
  if (!user) throw ApiError.notFound("User not found");
  return user;
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw ApiError.notFound("User not found");

  const matches = await bcrypt.compare(currentPassword, user.password);
  if (!matches) throw ApiError.badRequest("Current password is incorrect");
  if (currentPassword === newPassword) throw ApiError.badRequest("Choose a password different from the current one");

  await prisma.user.update({
    where: { id: userId },
    data: { password: await bcrypt.hash(newPassword, 10), mustChangePassword: false },
  });

  await recordAudit({ instituteId: user.instituteId, userId, action: "UPDATE", module: "auth", entityType: "User", entityId: userId });
  // Fresh tokens for this session; replacing the stored refresh hash signs out every other session.
  return issueTokens(user);
}

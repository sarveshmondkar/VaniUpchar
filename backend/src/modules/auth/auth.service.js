import bcrypt from "bcryptjs";
import { v4 as uuid } from "uuid";
import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { seedInstituteDefaults } from "../../utils/seedInstituteDefaults.js";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../../utils/tokens.js";
import { recordAudit } from "../../utils/auditLogger.js";
import { ADMIN_ROLE_CODE } from "../../constants/roles.js";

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

export async function registerInstitute(payload) {
  const existing = await prisma.user.findUnique({ where: { email: payload.email } });
  if (existing) throw ApiError.conflict("A user with this email already exists");

  const slugBase = payload.instituteName.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const slug = `${slugBase || "institute"}-${uuid().slice(0, 6)}`;
  const passwordHash = await bcrypt.hash(payload.password, 10);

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
      },
    });

    return { institute, admin };
  });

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

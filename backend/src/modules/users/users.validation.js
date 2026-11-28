import { z } from "zod";
import { THERAPIST_ROLE_CODE, SUPERVISOR_ROLE_CODE, ADMIN_ROLE_CODE, COORDINATOR_ROLE_CODE } from "../../constants/roles.js";

export const listUsersQuerySchema = z.object({
  page: z.string().optional(),
  pageSize: z.string().optional(),
  sortBy: z.string().optional(),
  sortDir: z.enum(["asc", "desc"]).optional(),
  search: z.string().optional(),
  roleId: z.string().uuid().optional(),
  roleCode: z.enum([ADMIN_ROLE_CODE, COORDINATOR_ROLE_CODE, SUPERVISOR_ROLE_CODE, THERAPIST_ROLE_CODE]).optional(),
  isActive: z.enum(["true", "false"]).optional(),
});

export const createUserSchema = z.object({
  name: z.string().min(2).max(150),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(72),
  roleId: z.string().uuid(),
  phone: z.string().optional(),
  employeeCode: z.string().max(50).optional(),
  qualification: z.string().max(150).optional(),
});

export const updateUserSchema = z.object({
  name: z.string().min(2).max(150).optional(),
  phone: z.string().optional(),
  roleId: z.string().uuid().optional(),
  employeeCode: z.string().max(50).optional(),
  qualification: z.string().max(150).optional(),
  isActive: z.boolean().optional(),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(8).max(72),
});

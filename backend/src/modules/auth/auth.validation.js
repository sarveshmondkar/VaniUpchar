import { z } from "zod";

// Registering an institute always creates its ADMIN user in one step.
export const registerInstituteSchema = z.object({
  instituteName: z.string().min(2).max(150),
  instituteEmail: z.string().trim().toLowerCase().email().optional(),
  institutePhone: z.string().optional(),
  adminName: z.string().min(2).max(150),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(72),
  phone: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const verifyEmailSchema = z.object({ token: z.string().min(20).max(200) });
export const resendVerificationSchema = z.object({ email: z.string().trim().toLowerCase().email() });

export const forgotPasswordSchema = z.object({ email: z.string().trim().toLowerCase().email() });
export const resetPasswordSchema = z.object({ token: z.string().min(20).max(200), password: z.string().min(8).max(72) });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(72),
});

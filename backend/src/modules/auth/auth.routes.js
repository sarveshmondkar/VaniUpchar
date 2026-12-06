import { Router } from "express";
import * as authController from "./auth.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authLimiter, loginLimiter } from "../../middlewares/security.middleware.js";
import { registerInstituteSchema, loginSchema, changePasswordSchema, verifyEmailSchema, resendVerificationSchema, forgotPasswordSchema, resetPasswordSchema } from "./auth.validation.js";

const router = Router();

router.post("/register", authLimiter, validate({ body: registerInstituteSchema }), authController.register);
router.post("/login", loginLimiter, validate({ body: loginSchema }), authController.login);
router.post("/verify-email", validate({ body: verifyEmailSchema }), authController.verifyEmail);
// Shares the sign-up limit: each call can send an email.
router.post("/resend-verification", authLimiter, validate({ body: resendVerificationSchema }), authController.resendVerification);
router.post("/forgot-password", authLimiter, validate({ body: forgotPasswordSchema }), authController.forgotPassword);
router.post("/reset-password", authLimiter, validate({ body: resetPasswordSchema }), authController.resetPassword);
router.post("/refresh", authController.refresh);
router.post("/logout", authController.logout);

router.use(authenticate);
router.get("/me", authController.me);
router.post("/change-password", validate({ body: changePasswordSchema }), authController.changePassword);

export default router;

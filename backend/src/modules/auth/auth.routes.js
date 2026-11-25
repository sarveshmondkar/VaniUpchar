import { Router } from "express";
import * as authController from "./auth.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authLimiter, loginLimiter } from "../../middlewares/security.middleware.js";
import { registerInstituteSchema, loginSchema, changePasswordSchema } from "./auth.validation.js";

const router = Router();

router.post("/register", authLimiter, validate({ body: registerInstituteSchema }), authController.register);
router.post("/login", loginLimiter, validate({ body: loginSchema }), authController.login);
router.post("/refresh", authController.refresh);
router.post("/logout", authController.logout);

router.use(authenticate);
router.get("/me", authController.me);
router.post("/change-password", validate({ body: changePasswordSchema }), authController.changePassword);

export default router;

import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middlewares/error.middleware.js";
import { mountSwagger } from "./docs/swagger.js";
import { verifyOrigin } from "./middlewares/security.middleware.js";

import authRoutes from "./modules/auth/auth.routes.js";
import userRoutes from "./modules/users/users.routes.js";
import roleRoutes from "./modules/roles/roles.routes.js";
import patientRoutes from "./modules/patients/patient.routes.js";
import caseRoutes from "./modules/cases/case.routes.js";
import assessmentRoutes from "./modules/assessments/assessment.routes.js";
import notificationRoutes from "./modules/notifications/notification.routes.js";
import planRoutes from "./modules/plans/plan.routes.js";
import sessionRoutes from "./modules/sessions/session.routes.js";
import reportRoutes from "./modules/reports/report.routes.js";
import feedbackRoutes from "./modules/feedback/feedback.routes.js";
import ratingRoutes from "./modules/ratings/rating.routes.js";
import dashboardRoutes from "./modules/dashboard/dashboard.routes.js";
import auditRoutes from "./modules/audit/audit.routes.js";
import masterRoutes from './modules/masters/masters.routes.js';
import reportTemplateRoutes from './modules/reportTemplates/reportTemplate.routes.js';
import chatRoutes from "./modules/chat/chat.routes.js";
import appointmentRoutes from "./modules/appointments/appointment.routes.js";
import instituteRoutes from "./modules/institute/institute.routes.js";

const app = express();
app.set("trust proxy", env.trustProxy);

app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true, limit: "5mb" }));
app.use(cors({ origin: env.corsOrigin, credentials: true, exposedHeaders: ["Content-Disposition"] }));
// Swagger UI is mounted before helmet so its inline assets are not blocked by the CSP.
if (env.swaggerEnabled) mountSwagger(app);

app.use(helmet());
app.use(verifyOrigin);
if (env.nodeEnv !== "test") app.use(morgan(env.nodeEnv === "production" ? "combined" : "dev"));

app.get("/", (req, res) => {
  res.json({ success: true, message: "VaniUpchar Backend Running", version: "1.0.0" });
});

app.get("/health", (req, res) => {
  res.json({ success: true, status: "ok", timestamp: new Date().toISOString() });
});

/**
 * ROUTES
 */
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/roles", roleRoutes);
app.use("/api/patients", patientRoutes);
app.use("/api/cases/:caseId/assessments", assessmentRoutes);
app.use("/api/cases", caseRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/plans", planRoutes);
app.use("/api/sessions", sessionRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/ratings", ratingRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/audit-logs", auditRoutes);
app.use('/api/masters', masterRoutes);
app.use('/api/report-templates', reportTemplateRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/institute", instituteRoutes);

/**
 * 404 + GLOBAL ERROR HANDLER
 * Must be registered after all routes.
 */
app.use(notFoundHandler);
app.use(errorHandler);

export default app;

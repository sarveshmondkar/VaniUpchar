import { env } from "../config/env.js";
import { zodToSchema, zodToQueryParameters } from "./zodToOpenApi.js";

import { registerInstituteSchema, loginSchema, changePasswordSchema } from "../modules/auth/auth.validation.js";
import { listUsersQuerySchema, createUserSchema, updateUserSchema } from "../modules/users/users.validation.js";
import { listPatientsQuerySchema, createPatientSchema, updatePatientSchema } from "../modules/patients/patient.validation.js";
import {
  listCasesQuerySchema,
  createCaseSchema,
  updateCaseSchema,
  allocateCaseSchema,
  closeCaseSchema,
} from "../modules/cases/case.validation.js";
import { listPlansQuerySchema, createPlanSchema, updatePlanSchema, reviewPlanSchema } from "../modules/plans/plan.validation.js";
import { listSessionsQuerySchema, createSessionSchema, updateSessionSchema } from "../modules/sessions/session.validation.js";
import { listReportsQuerySchema, createReportSchema, updateReportSchema, reviewReportSchema } from "../modules/reports/report.validation.js";
import { listFeedbackQuerySchema, createFeedbackSchema } from "../modules/feedback/feedback.validation.js";
import { listRatingsQuerySchema, rateCaseSchema } from "../modules/ratings/rating.validation.js";
import { listNotificationsQuerySchema } from "../modules/notifications/notification.validation.js";
import { listAuditQuerySchema } from "../modules/audit/audit.validation.js";

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const errRef = (name) => ({ $ref: `#/components/responses/${name}` });

// ------------------------------------------------------------------
// Endpoint table. One row per route — keep in sync with src/app.js and
// the modules/*/*.routes.js files (scripts verify this; see README).
//   access : who may call it (shown in the description)
//   body / query : Zod schemas, converted automatically
//   id     : path has an {id} parameter
//   status : success status (default 200)
//   list   : paginated response envelope
//   open   : public route (no cookie needed)
// ------------------------------------------------------------------
const ENDPOINTS = [
  // ---- Auth
  ["post", "/auth/register", "Auth", "Register an institute and its admin", { open: true, status: 201, body: registerInstituteSchema, access: "Public. Creates the institute, seeds the 4 roles and logs the admin in (sets cookies)." }],
  ["post", "/auth/login", "Auth", "Log in", { open: true, body: loginSchema, access: "Public. Sets the HttpOnly access + refresh cookies." }],
  ["post", "/auth/refresh", "Auth", "Refresh the session", { open: true, access: "Uses the refresh cookie (no body). Rotates both cookies." }],
  ["post", "/auth/logout", "Auth", "Log out", { open: true, access: "Clears the auth cookies." }],
  ["get", "/auth/me", "Auth", "Current user with role and permissions", {}],
  ["post", "/auth/change-password", "Auth", "Change own password", { body: changePasswordSchema, access: "Signs the user out of all other sessions." }],

  // ---- Users & roles
  ["get", "/users", "Users", "List staff", { list: true, query: listUsersQuerySchema, access: "Permission `users:view`." }],
  ["post", "/users", "Users", "Create a staff user", { status: 201, body: createUserSchema, access: "Permission `users:create` (Admin)." }],
  ["get", "/users/{id}", "Users", "Get a user", { id: true, access: "Permission `users:view`." }],
  ["patch", "/users/{id}", "Users", "Update a user", { id: true, body: updateUserSchema, access: "Permission `users:edit` (Admin)." }],
  ["delete", "/users/{id}", "Users", "Deactivate a user", { id: true, access: "Permission `users:delete` (Admin). Cannot deactivate yourself." }],
  ["get", "/roles", "Users", "List roles of the institute", { access: "Permission `roles:view`." }],

  // ---- Patients
  ["get", "/patients", "Patients", "List patients", { list: true, query: listPatientsQuerySchema, access: "Permission `patients:view`. Search is case-insensitive." }],
  ["post", "/patients", "Patients", "Register a patient (auto code PT-0001)", { status: 201, body: createPatientSchema, access: "Admin, Coordinator." }],
  ["get", "/patients/{id}", "Patients", "Get a patient with their cases", { id: true, access: "Permission `patients:view`." }],
  ["patch", "/patients/{id}", "Patients", "Update a patient", { id: true, body: updatePatientSchema, access: "Admin, Coordinator." }],
  ["delete", "/patients/{id}", "Patients", "Soft-delete a patient", { id: true, conflict: true, access: "Admin. Blocked while the patient has open cases." }],

  // ---- Cases
  ["get", "/cases", "Cases", "List cases (role-scoped)", { list: true, query: listCasesQuerySchema, access: "Therapist sees own cases, supervisor sees supervised cases, others see all. `status` accepts a comma-separated list. Items include `reportDue`." }],
  ["post", "/cases", "Cases", "Register a case (auto number CS-2026-0001)", { status: 201, body: createCaseSchema, access: "Admin, Coordinator." }],
  ["get", "/cases/{id}", "Cases", "Get a case", { id: true, access: "Role-scoped. Includes `reportDue`." }],
  ["patch", "/cases/{id}", "Cases", "Update case details", { id: true, body: updateCaseSchema, conflict: true, access: "Permission `cases:edit`. Closed cases are read-only." }],
  ["delete", "/cases/{id}", "Cases", "Soft-delete a case", { id: true, conflict: true, access: "Admin. Blocked once sessions are logged." }],
  ["post", "/cases/{id}/allocate", "Cases", "Allocate / re-allocate to a therapist and supervisor", { id: true, body: allocateCaseSchema, conflict: true, access: "Admin, Coordinator. Keeps allocation history and notifies both users." }],
  ["post", "/cases/{id}/close", "Cases", "Close a case as IMPROVED or DISCONTINUED", { id: true, body: closeCaseSchema, conflict: true, access: "Permission `cases:edit` (Admin, Supervisor of the case). A reason is required to discontinue." }],
  ["get", "/cases/{id}/allocations", "Cases", "Allocation history of a case", { id: true, access: "Role-scoped." }],
  ["get", "/cases/{id}/timeline", "Cases", "Chronological case file", { id: true, access: "Plans, sessions, reports and feedback, newest first." }],

  // ---- Therapy plans
  ["get", "/plans", "Therapy plans", "List therapy plans", { list: true, query: listPlansQuerySchema, access: "Role-scoped." }],
  ["post", "/plans", "Therapy plans", "Create a plan (goals + activities)", { status: 201, body: createPlanSchema, conflict: true, access: "Therapist allocated to the case. One open plan per case; versions auto-increment." }],
  ["get", "/plans/{id}", "Therapy plans", "Get a plan with goals and activities", { id: true, access: "Role-scoped." }],
  ["patch", "/plans/{id}", "Therapy plans", "Edit a draft / returned plan", { id: true, body: updatePlanSchema, conflict: true, access: "Allocated therapist. Supplying `goals` replaces the whole goal tree." }],
  ["post", "/plans/{id}/submit", "Therapy plans", "Submit the plan for supervisor review", { id: true, conflict: true, access: "Allocated therapist. Notifies the supervisor." }],
  ["post", "/plans/{id}/review", "Therapy plans", "Approve or request changes", { id: true, body: reviewPlanSchema, conflict: true, access: "Supervisor of the case, or Admin. Approving the first plan makes the case ACTIVE." }],

  // ---- Sessions
  ["get", "/sessions", "Sessions", "List sessions", { list: true, query: listSessionsQuerySchema, access: "Role-scoped." }],
  ["post", "/sessions", "Sessions", "Log a therapy session", { status: 201, body: createSessionSchema, conflict: true, access: "Allocated therapist, case must be ACTIVE (approved plan). Fires a 'report due' alert when 10 completed sessions are reached." }],
  ["get", "/sessions/{id}", "Sessions", "Get a session", { id: true, access: "Role-scoped." }],
  ["patch", "/sessions/{id}", "Sessions", "Edit a session", { id: true, body: updateSessionSchema, conflict: true, access: "Allocated therapist. Locked once covered by a submitted/approved report." }],

  // ---- Progress reports
  ["get", "/reports", "Progress reports", "List progress reports", { list: true, query: listReportsQuerySchema, access: "Role-scoped." }],
  ["post", "/reports", "Progress reports", "Create a progress report", { status: 201, body: createReportSchema, conflict: true, access: "Allocated therapist. Needs at least 10 completed sessions since the last report; the session range is computed by the server." }],
  ["get", "/reports/{id}", "Progress reports", "Get a report with the sessions it covers", { id: true, access: "Role-scoped." }],
  ["patch", "/reports/{id}", "Progress reports", "Edit a draft / returned report", { id: true, body: updateReportSchema, conflict: true, access: "Allocated therapist." }],
  ["post", "/reports/{id}/submit", "Progress reports", "Submit the report for evaluation", { id: true, conflict: true, access: "Allocated therapist. Notifies the supervisor." }],
  ["post", "/reports/{id}/review", "Progress reports", "Approve or return the report", { id: true, body: reviewReportSchema, conflict: true, access: "Supervisor of the case, or Admin. Approval starts the next 10-session cycle." }],

  // ---- Feedback & ratings
  ["get", "/feedback", "Feedback & ratings", "List supervisor feedback", { list: true, query: listFeedbackQuerySchema, access: "Role-scoped." }],
  ["post", "/feedback", "Feedback & ratings", "Give feedback on a case / plan / report / session", { status: 201, body: createFeedbackSchema, access: "Supervisor of the case, or Admin. Notifies the therapist." }],
  ["get", "/ratings", "Feedback & ratings", "List clinical ratings", { list: true, query: listRatingsQuerySchema, access: "Therapists see their own, supervisors the ones they gave." }],
  ["post", "/ratings", "Feedback & ratings", "Rate the therapist of a case (upsert)", { body: rateCaseSchema, conflict: true, access: "Supervisor of the case, or Admin. Needs at least one logged session. `overallScore` is the mean of the 5 scores." }],
  ["get", "/ratings/therapists/{id}/summary", "Feedback & ratings", "Average ratings of a therapist", { id: true, access: "Therapists can only view their own." }],

  // ---- Dashboard
  ["get", "/dashboard", "Dashboard", "Role-specific dashboard counters", { access: "Payload differs for therapist, supervisor and admin/coordinator." }],
  ["get", "/dashboard/workload", "Dashboard", "Open-case load per therapist and supervisor", { access: "Admin, Coordinator." }],

  // ---- Notifications & audit
  ["get", "/notifications", "Notifications", "List my notifications", { list: true, query: listNotificationsQuerySchema, access: "`meta.unreadCount` is included. Live push: Socket.IO event `notification:new`." }],
  ["patch", "/notifications/read-all", "Notifications", "Mark all as read", {}],
  ["patch", "/notifications/{id}/read", "Notifications", "Mark one as read", { id: true }],
  ["get", "/audit-logs", "Audit", "List audit logs", { list: true, query: listAuditQuerySchema, access: "Admin only." }],
];

const TAG_DESCRIPTIONS = {
  Auth: "Institute registration, login and session cookies.",
  Users: "Staff accounts and roles (Admin, Coordinator, Supervisor, Therapist).",
  Patients: "Patient registry.",
  Cases: "Therapy cases: registration, allocation, closure.",
  "Therapy plans": "Goals and activities written by the therapist, reviewed by the supervisor.",
  Sessions: "Therapy session log.",
  "Progress reports": "Report after at least 10 sessions, evaluated by the supervisor.",
  "Feedback & ratings": "Supervisor feedback and clinical ratings.",
  Dashboard: "Role-specific counters and workload.",
  Notifications: "In-app notifications.",
  Audit: "Audit trail.",
};

function buildOperation(method, path, tag, summary, opts) {
  const { access, body, query, id, status = 200, list, open, conflict } = opts;

  const parameters = [];
  if (id) parameters.push({ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } });
  if (query) parameters.push(...zodToQueryParameters(query));

  const responses = {
    [status]: {
      description: status === 201 ? "Created" : "Success",
      content: { "application/json": { schema: ref(list ? "PaginatedResponse" : "SuccessResponse") } },
    },
  };
  if (body || query || id) responses[400] = errRef("ValidationError");
  if (!open) responses[401] = errRef("Unauthorized");
  if (!open) responses[403] = errRef("Forbidden");
  if (id || conflict) responses[404] = errRef("NotFound");
  if (conflict) responses[409] = errRef("Conflict");

  return {
    tags: [tag],
    summary,
    ...(access ? { description: access } : {}),
    ...(open ? { security: [] } : {}),
    ...(parameters.length ? { parameters } : {}),
    ...(body ? { requestBody: { required: true, content: { "application/json": { schema: zodToSchema(body) } } } } : {}),
    responses,
  };
}

export function buildOpenApiSpec() {
  const paths = {};
  for (const [method, path, tag, summary, opts] of ENDPOINTS) {
    paths[path] = { ...(paths[path] || {}), [method]: buildOperation(method, path, tag, summary, opts) };
  }

  const error = (description) => ({
    description,
    content: { "application/json": { schema: ref("ErrorResponse") } },
  });

  return {
    openapi: "3.0.3",
    info: {
      title: "VaniUpchar API",
      version: "1.0.0",
      description: [
        "Speech-Language Therapy Clinical Services — Smart India Hackathon 2024, PS **SIH1714** (Ministry of Social Justice and Empowerment).",
        "",
        "**Authentication:** cookie based. Call `POST /auth/login` (or `/auth/register`) from this page first; the browser stores the HttpOnly cookie and sends it with every *Try it out* request.",
        "",
        "**Workflow:** allocate case → therapist plan → supervisor review → sessions → progress report (≥ 10 sessions) → supervisor evaluation → feedback + clinical rating → close case.",
        "",
        "**Live notifications:** connect a Socket.IO client with credentials and listen for `notification:new`.",
      ].join("\n"),
    },
    servers: [{ url: "/api", description: "This server" }],
    tags: Object.entries(TAG_DESCRIPTIONS).map(([name, description]) => ({ name, description })),
    security: [{ cookieAuth: [] }],
    paths,
    components: {
      securitySchemes: {
        cookieAuth: { type: "apiKey", in: "cookie", name: env.authCookies.accessName, description: "HttpOnly access-token cookie set by /auth/login." },
      },
      schemas: {
        SuccessResponse: {
          type: "object",
          properties: { success: { type: "boolean", example: true }, message: { type: "string" }, data: {}, meta: { type: "object" } },
        },
        PaginatedResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            message: { type: "string" },
            data: { type: "array", items: {} },
            meta: {
              type: "object",
              properties: {
                pagination: {
                  type: "object",
                  properties: {
                    page: { type: "integer" },
                    pageSize: { type: "integer" },
                    totalItems: { type: "integer" },
                    totalPages: { type: "integer" },
                    hasNextPage: { type: "boolean" },
                    hasPreviousPage: { type: "boolean" },
                  },
                },
              },
            },
          },
        },
        ErrorResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            message: { type: "string" },
            errors: {
              type: "array",
              description: "Present on validation failures.",
              items: { type: "object", properties: { field: { type: "string" }, message: { type: "string" } } },
            },
          },
        },
      },
      responses: {
        ValidationError: error("Validation failed"),
        Unauthorized: error("Missing or invalid authentication cookie"),
        Forbidden: error("Role or permission does not allow this action"),
        NotFound: error("Resource not found"),
        Conflict: error("Action not allowed in the current state"),
      },
    },
  };
}

import { env } from "../config/env.js";
import { zodToSchema, zodToQueryParameters } from "./zodToOpenApi.js";

import { registerInstituteSchema, loginSchema, changePasswordSchema, verifyEmailSchema, resendVerificationSchema, forgotPasswordSchema, resetPasswordSchema as resetPasswordByLinkSchema } from "../modules/auth/auth.validation.js";
import { listUsersQuerySchema, createUserSchema, updateUserSchema, resetPasswordSchema } from "../modules/users/users.validation.js";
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
import { createAssessmentSchema, updateAssessmentSchema } from "../modules/assessments/assessment.validation.js";
import { listAppointmentsQuerySchema, createAppointmentSchema, updateAppointmentSchema, cancelAppointmentSchema, workingHoursSchema, workingHoursQuerySchema } from "../modules/appointments/appointment.validation.js";
import { listReportsQuerySchema, createReportSchema, updateReportSchema, reviewReportSchema } from "../modules/reports/report.validation.js";
import { listFeedbackQuerySchema, createFeedbackSchema } from "../modules/feedback/feedback.validation.js";
import { listRatingsQuerySchema, rateCaseSchema } from "../modules/ratings/rating.validation.js";
import { updateRulesSchema } from "../modules/institute/institute.validation.js";
import { listNotificationsQuerySchema } from "../modules/notifications/notification.validation.js";
import { listAuditQuerySchema } from "../modules/audit/audit.validation.js";
import { optionsQuerySchema, createMasterBodySchema, updateMasterBodySchema } from "../modules/masters/masters.validation.js";
import {
  listTemplatesQuerySchema,
  createReportTemplateBodySchema,
  updateReportTemplateBodySchema,
  renderTemplateBodySchema,
} from "../modules/reportTemplates/reportTemplate.validation.js";
import { createRoleSchema, updateRoleSchema, updateRolePermissionsSchema } from "../modules/roles/roles.validation.js";
import {
  listChatUsersQuerySchema,
  startConversationSchema,
  listMessagesQuerySchema,
  sendMessageSchema,
  uploadQuerySchema,
  downloadQuerySchema,
} from "../modules/chat/chat.validation.js";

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
  ["post", "/auth/register", "Auth", "Register an institute and its admin", { open: true, status: 201, body: registerInstituteSchema, access: "Public. Creates the institute and seeds the 4 roles. With email verification on (RESEND_API_KEY set) it returns `{ verificationRequired, email, emailSent }` and emails a confirmation link; otherwise it logs the admin in (sets cookies)." }],
  ["post", "/auth/verify-email", "Auth", "Confirm an email address", { open: true, body: verifyEmailSchema, access: "Public. The token from the emailed link; single use, valid 24 hours." }],
  ["post", "/auth/forgot-password", "Auth", "Email a password reset link", { open: true, body: forgotPasswordSchema, access: "Public, rate-limited. Same answer whether or not the account exists. 503 when email isn't set up (no RESEND_API_KEY)." }],
  ["post", "/auth/reset-password", "Auth", "Set a new password from the emailed link", { open: true, body: resetPasswordByLinkSchema, access: "Public. Single-use token, valid 1 hour. Signs the person out everywhere." }],
  ["post", "/auth/resend-verification", "Auth", "Email a new confirmation link", { open: true, body: resendVerificationSchema, access: "Public, rate-limited. Same answer whether or not the account exists." }],
  ["post", "/auth/login", "Auth", "Log in", { open: true, body: loginSchema, access: "Public. Sets the HttpOnly access + refresh cookies. 403 with `details.code: EMAIL_NOT_VERIFIED` until a new institute's admin confirms their email." }],
  ["post", "/auth/refresh", "Auth", "Refresh the session", { open: true, access: "Uses the refresh cookie (no body). Rotates both cookies." }],
  ["post", "/auth/logout", "Auth", "Log out", { open: true, access: "Clears the auth cookies." }],
  ["get", "/auth/me", "Auth", "Current user with role and permissions", {}],
  ["post", "/auth/change-password", "Auth", "Change own password", { body: changePasswordSchema, access: "Signs the user out of all other sessions." }],

  // ---- Users & roles
  ["get", "/users", "Users", "List staff", { list: true, query: listUsersQuerySchema, access: "Permission `users:view`." }],
  ["post", "/users", "Users", "Create a staff user", { status: 201, body: createUserSchema, access: "Permission `users:create` (Admin). The role must rank below your own (Admin may assign any)." }],
  ["get", "/users/{id}", "Users", "Get a user", { id: true, access: "Permission `users:view`." }],
  ["patch", "/users/{id}", "Users", "Update a user", { id: true, body: updateUserSchema, access: "Permission `users:edit` (Admin). Only staff ranked below you, and only roles ranked below you." }],
  ["post", "/users/{id}/reset-password", "Users", "Set a new temporary password", { id: true, body: resetPasswordSchema, access: "Permission `users:edit`. Only staff ranked below you; not yourself. Signs them out everywhere." }],
  ["delete", "/users/{id}", "Users", "Deactivate a user", { id: true, access: "Permission `users:delete` (Admin). Cannot deactivate yourself or anyone ranked at or above you." }],
  ["get", "/roles", "Roles & permissions", "List roles with their permission matrix and member count", { access: "Permission `roles:view`." }],
  ["post", "/roles", "Roles & permissions", "Create a custom role", { status: 201, body: createRoleSchema, conflict: true, access: "Permission `roles:create` (Admin). Starts view-only (users, roles and audit excluded); rank must be below your own." }],
  ["get", "/roles/{id}", "Roles & permissions", "Get a role with its permissions", { id: true, access: "Permission `roles:view`." }],
  ["patch", "/roles/{id}", "Roles & permissions", "Rename a role, change rank or deactivate it", { id: true, body: updateRoleSchema, conflict: true, access: "Permission `roles:edit`. Only roles below your own; system roles keep their rank." }],
  ["delete", "/roles/{id}", "Roles & permissions", "Deactivate a custom role", { id: true, conflict: true, access: "Permission `roles:delete`. System roles and roles with members cannot be deleted." }],
  ["put", "/roles/{id}/permissions", "Roles & permissions", "Replace the permission matrix of a role", { id: true, body: updateRolePermissionsSchema, access: "Permission `roles:edit`. Admin permissions are fixed; you cannot grant what you do not hold. create/edit/delete imply view. Takes effect on the user's next request." }],

  // ---- Patients
  ["get", "/patients", "Patients", "List patients", { list: true, query: listPatientsQuerySchema, access: "Permission `patients:view`. Therapists and supervisors see only patients with a case they work on. Search is case-insensitive." }],
  ["post", "/patients", "Patients", "Register a patient (auto code PT-0001)", { status: 201, body: createPatientSchema, conflict: true, access: "Admin, Coordinator. A likely duplicate (same name plus date of birth or phone) returns 409 with `details.duplicates`; resend with `confirmDuplicate: true` to register anyway." }],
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
  ["get", "/cases/{caseId}/assessments", "Cases", "Assessments of a case, newest first", { access: "Role-scoped like the case." }],
  ["post", "/cases/{caseId}/assessments", "Cases", "Record an assessment", { status: 201, body: createAssessmentSchema, conflict: true, access: "Therapist allocated to the case, while it is open. Case history, oral-motor exam, hearing screen, standardised test scores, clinical impression." }],
  ["patch", "/cases/{caseId}/assessments/{id}", "Cases", "Correct an assessment", { body: updateAssessmentSchema, conflict: true, access: "Only the therapist who wrote it, while the case is open." }],
  ["get", "/cases/{id}/progress", "Cases", "Goal-by-goal outcome data", { id: true, access: "Baseline/target per goal and accuracy per session, across approved plan versions." }],

  // ---- Therapy plans
  ["get", "/plans", "Therapy plans", "List therapy plans", { list: true, query: listPlansQuerySchema, access: "Role-scoped." }],
  ["post", "/plans", "Therapy plans", "Create a plan (goals + activities)", { status: 201, body: createPlanSchema, conflict: true, access: "Therapist allocated to the case. One open plan per case; versions auto-increment." }],
  ["get", "/plans/{id}", "Therapy plans", "Get a plan with goals and activities", { id: true, access: "Role-scoped." }],
  ["patch", "/plans/{id}", "Therapy plans", "Edit a draft / returned plan", { id: true, body: updatePlanSchema, conflict: true, access: "Allocated therapist. Supplying `goals` replaces the whole goal tree." }],
  ["post", "/plans/{id}/submit", "Therapy plans", "Submit the plan for supervisor review", { id: true, conflict: true, access: "Allocated therapist. Notifies the supervisor." }],
  ["post", "/plans/{id}/review", "Therapy plans", "Approve or request changes", { id: true, body: reviewPlanSchema, conflict: true, access: "Supervisor of the case, or Admin. Approving the first plan makes the case ACTIVE." }],

  // ---- Sessions
  ["get", "/sessions", "Sessions", "List sessions", { list: true, query: listSessionsQuerySchema, access: "Role-scoped." }],
  ["post", "/sessions", "Sessions", "Log a therapy session", { status: 201, body: createSessionSchema, conflict: true, access: "Allocated therapist, case must be ACTIVE (approved plan). Fires a 'report due' alert when the institute's session threshold is reached." }],
  ["get", "/sessions/{id}", "Sessions", "Get a session", { id: true, access: "Role-scoped." }],
  ["patch", "/sessions/{id}", "Sessions", "Edit a session", { id: true, body: updateSessionSchema, conflict: true, access: "Allocated therapist. Locked once covered by a submitted/approved report." }],

  // ---- Appointments
  ["get", "/appointments", "Appointments", "List appointments in a date range", { query: listAppointmentsQuerySchema, access: "Role-scoped. Defaults to the next 7 days; at most 62 days per request." }],
  ["post", "/appointments", "Appointments", "Book an appointment (optionally weekly)", { status: 201, body: createAppointmentSchema, conflict: true, access: "Permission `appointments:create`. Case must be allocated and open. Each visit must be inside the therapist's working hours (if set) and not overlap another visit. `repeatWeeks` books a weekly series all-or-nothing; a 409 lists the clashing dates in `details`." }],
  ["get", "/appointments/working-hours", "Appointments", "A therapist's weekly working hours", { query: workingHoursQuerySchema, access: "Defaults to the signed-in user. Times are minutes from midnight, clinic time; weekday 0 = Sunday." }],
  ["put", "/appointments/working-hours/{userId}", "Appointments", "Replace a therapist's weekly working hours", { body: workingHoursSchema, access: "Therapists set their own; coordinators and admins set any therapist's. An empty list removes the restriction." }],
  ["patch", "/appointments/{id}", "Appointments", "Reschedule or edit notes", { id: true, body: updateAppointmentSchema, conflict: true, access: "Only while SCHEDULED. A new time re-arms the reminder." }],
  ["post", "/appointments/{id}/cancel", "Appointments", "Cancel with a reason", { id: true, body: cancelAppointmentSchema, conflict: true, access: "Only while SCHEDULED. `series: true` also cancels the later visits of the same weekly booking." }],
  ["post", "/appointments/{id}/arrived", "Appointments", "Check the patient in", { id: true, conflict: true, access: "Permission `appointments:edit`. Only today's scheduled visits (clinic time). Notifies the therapist." }],
  ["post", "/appointments/{id}/missed", "Appointments", "Mark a no-show", { id: true, conflict: true, access: "Only after the start time. Attended visits are closed by logging a session with `appointmentId`." }],

  // ---- Institute rules
  ["get", "/institute/rules", "Institute", "Report threshold and rating weights", { access: "Any signed-in user of the institute." }],
  ["put", "/institute/rules", "Institute", "Change the report threshold or rating weights", { body: updateRulesSchema, access: "Admin only. `reportSessionThreshold` 1–50; `ratingWeights` needs all five criteria, each 1–5." }],

  // ---- Progress reports
  ["get", "/reports", "Progress reports", "List progress reports", { list: true, query: listReportsQuerySchema, access: "Role-scoped." }],
  ["post", "/reports", "Progress reports", "Create a progress report", { status: 201, body: createReportSchema, conflict: true, access: "Allocated therapist. Needs at least the institute's threshold of completed sessions (default 10) since the last report; the session range is computed by the server." }],
  ["get", "/reports/{id}", "Progress reports", "Get a report with the sessions it covers", { id: true, access: "Role-scoped." }],
  ["patch", "/reports/{id}", "Progress reports", "Edit a draft / returned report", { id: true, body: updateReportSchema, conflict: true, access: "Allocated therapist." }],
  ["post", "/reports/{id}/submit", "Progress reports", "Submit the report for evaluation", { id: true, conflict: true, access: "Allocated therapist. Notifies the supervisor." }],
  ["post", "/reports/{id}/review", "Progress reports", "Approve or return the report", { id: true, body: reviewReportSchema, conflict: true, access: "Supervisor of the case, or Admin. Approval starts the next report cycle." }],

  // ---- Feedback & ratings
  ["get", "/feedback", "Feedback & ratings", "List supervisor feedback", { list: true, query: listFeedbackQuerySchema, access: "Role-scoped." }],
  ["post", "/feedback", "Feedback & ratings", "Give feedback on a case / plan / report / session", { status: 201, body: createFeedbackSchema, access: "Supervisor of the case, or Admin. Notifies the therapist." }],
  ["get", "/ratings", "Feedback & ratings", "List clinical ratings", { list: true, query: listRatingsQuerySchema, access: "Therapists see their own, supervisors the ones they gave." }],
  ["post", "/ratings", "Feedback & ratings", "Rate the therapist of a case (upsert)", { body: rateCaseSchema, conflict: true, access: "Supervisor of the case, or Admin. Needs at least one logged session. `overallScore` is the mean of the 5 scores." }],
  ["get", "/ratings/therapists/{id}/summary", "Feedback & ratings", "Average ratings of a therapist", { id: true, access: "Therapists can only view their own." }],

  // ---- Dashboard
  ["get", "/dashboard", "Dashboard", "Role-specific dashboard counters", { access: "Payload differs for therapist, supervisor and admin/coordinator." }],
  ["get", "/dashboard/review-queue", "Dashboard", "Plans and reports awaiting review, oldest first", { access: "Supervisor (own cases) or Admin. Items waiting `slaDays` or longer are flagged `overdue`." }],
  ["get", "/dashboard/workload", "Dashboard", "Open-case load per therapist and supervisor", { access: "Admin, Coordinator." }],

  // ---- Masters
  ["get", "/masters/options", "Masters", "Dropdown options for forms", { query: optionsQuerySchema, access: "Any signed-in user. `types` is a comma-separated list of type codes. Response is keyed by code; each option has `label`, `systemValue`, `color` and `value` (what a form should store)." }],
  ["get", "/masters/types", "Masters", "List master types", { access: "Permission `masters:view`." }],
  ["get", "/masters/values/{typeCode}", "Masters", "List all values of a master type (incl. inactive)", { access: "Permission `masters:view`. Defaults are created on first use." }],
  ["post", "/masters/values/{typeCode}", "Masters", "Add a value", { status: 201, body: createMasterBodySchema, conflict: true, access: "Permission `masters:create`. `systemValue` must be one of the type's system values; several labels may map to one system value." }],
  ["patch", "/masters/values/{id}", "Masters", "Edit, make default, or (re)activate a value", { id: true, body: updateMasterBodySchema, conflict: true, access: "Permission `masters:edit`." }],
  ["delete", "/masters/values/{id}", "Masters", "Deactivate a value", { id: true, access: "Permission `masters:delete` (Admin). PATCH `isActive: true` restores it." }],

  // ---- Report templates
  ["get", "/report-templates/variables", "Report templates", "Placeholders usable in template text", { access: "Permission `report_templates:view`." }],
  ["get", "/report-templates", "Report templates", "List active templates (standard ones are created on first use)", { query: listTemplatesQuerySchema, access: "Permission `report_templates:view`. Returns `{items, reportTypes}`." }],
  ["post", "/report-templates", "Report templates", "Create a custom template", { status: 201, body: createReportTemplateBodySchema, access: "Permission `report_templates:create` (Admin, Supervisor)." }],
  ["get", "/report-templates/{id}", "Report templates", "Get a template", { id: true, access: "Permission `report_templates:view`." }],
  ["patch", "/report-templates/{id}", "Report templates", "Update a template", { id: true, body: updateReportTemplateBodySchema, access: "Permission `report_templates:edit`. Standard templates keep their name and type." }],
  ["post", "/report-templates/{id}/reset", "Report templates", "Restore a standard template's wording", { id: true, access: "Permission `report_templates:edit`." }],
  ["post", "/report-templates/{id}/render", "Report templates", "Fill a progress template with a case's data", { id: true, body: renderTemplateBodySchema, access: "Returns `{summary, goalsProgress}` for POST /reports. Nothing is saved." }],
  ["delete", "/report-templates/{id}", "Report templates", "Deactivate a custom template", { id: true, access: "Permission `report_templates:delete` (Admin). Standard templates cannot be deleted." }],

  // ---- Notifications & audit
  ["get", "/notifications", "Notifications", "List my notifications", { list: true, query: listNotificationsQuerySchema, access: "`meta.unreadCount` is included. Live push: Socket.IO event `notification:new`." }],
  ["patch", "/notifications/read-all", "Notifications", "Mark all as read", {}],
  ["patch", "/notifications/{id}/read", "Notifications", "Mark one as read", { id: true }],
    // ---- Chat
  ["get", "/chat/users", "Chat", "Everyone I can chat with (\"All\" tab)", { query: listChatUsersQuerySchema, access: "Permission `chat:view`. Active staff of my institute, online first. Each row has `online`, `lastSeenAt`, `conversationId` and `unreadCount`." }],
  ["get", "/chat/conversations", "Chat", "Recent conversations (\"Recent\" tab)", { access: "Permission `chat:view`. Only conversations with at least one message, newest first, with `lastMessage.preview` and `unreadCount`." }],
  ["get", "/chat/unread-count", "Chat", "Total unread messages", { access: "Permission `chat:view`. Used for the sidebar badge." }],
  ["post", "/chat/conversations", "Chat", "Open (or create) the chat with a user", { body: startConversationSchema, access: "Permission `chat:create`. Idempotent: the same pair always gets the same conversation." }],
  ["get", "/chat/conversations/{id}", "Chat", "Get one conversation with its peer", { id: true, access: "Participants only." }],
  ["get", "/chat/conversations/{id}/messages", "Chat", "Messages, oldest to newest within the page", { id: true, query: listMessagesQuerySchema, access: "Participants only. Pass `meta.nextCursor` as `cursor` to load older messages. `meta.peerLastReadAt` drives read ticks." }],
  ["post", "/chat/conversations/{id}/messages", "Chat", "Send a message (text and/or uploaded files)", { id: true, status: 201, body: sendMessageSchema, access: "Permission `chat:create`. `attachmentIds` come from POST /chat/uploads. Pushes `chat:message` and a bell notification to the other person." }],
  ["post", "/chat/conversations/{id}/read", "Chat", "Mark the conversation as read", { id: true, access: "Participants only. Also clears its bell notification and pushes `chat:read`." }],
  ["delete", "/chat/messages/{id}", "Chat", "Delete one of my messages", { id: true, access: "Sender only (soft delete). Pushes `chat:deleted`." }],
  ["post", "/chat/uploads", "Chat", "Upload a file to attach to a message", { status: 201, query: uploadQuerySchema, access: "Permission `chat:create`. Send the raw file as the body with `Content-Type: application/octet-stream` and the name in `?fileName=`. Max size `CHAT_MAX_UPLOAD_MB` (10). Allowed: jpg, png, gif, webp, pdf, doc(x), xls(x), ppt(x), txt, csv, zip, mp3, wav, m4a. Content is checked against the extension." }],
  ["get", "/chat/attachments/{id}/download", "Chat", "Download / view an attachment", { id: true, query: downloadQuerySchema, access: "Participants only. Images and PDFs open inline unless `?download=1`." }],
  ["get", "/audit-logs", "Audit", "List audit logs", { list: true, query: listAuditQuerySchema, access: "Admin only." }],
];

const TAG_DESCRIPTIONS = {
  Auth: "Institute registration, login and session cookies.",
  Users: "Staff accounts.",
  "Roles & permissions": "Configurable RBAC: roles and the view/create/edit/delete matrix per module.",
  Patients: "Patient registry.",
  Cases: "Therapy cases: registration, allocation, closure.",
  "Therapy plans": "Goals and activities written by the therapist, reviewed by the supervisor.",
  Sessions: "Therapy session log.",
  "Progress reports": "Report after the institute's session threshold (default 10), evaluated by the supervisor.",
  "Feedback & ratings": "Supervisor feedback and clinical ratings.",
  Dashboard: "Role-specific counters and workload.",
  Masters: "Configurable dropdown values mapped to fixed system values.",
  "Report templates": "Section-based skeletons for progress reports with {{placeholders}}.",
  Notifications: "In-app notifications.",
  Audit: "Audit trail.",
  Chat: "One-to-one staff chat with files, presence and live delivery over Socket.IO (events: `chat:message`, `chat:read`, `chat:deleted`, `chat:typing`, `presence:snapshot`, `presence:update`).",
};

function buildOperation(method, path, tag, summary, opts) {
  const { access, body, query, status = 200, list, open, conflict } = opts;

  // Every {name} in the path is a uuid path parameter.
  const parameters = [...path.matchAll(/\{(\w+)\}/g)].map(([, name]) => ({ name, in: "path", required: true, schema: { type: "string", format: "uuid" } }));
  const id = parameters.length > 0;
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
        "**Workflow:** allocate case → therapist plan → supervisor review → sessions → progress report (after N sessions, set per institute) → supervisor evaluation → feedback + clinical rating → close case.",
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
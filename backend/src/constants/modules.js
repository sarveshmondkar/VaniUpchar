// Canonical module keys used across RolePermission / AuditLog. Keep this list
// in sync with the route groups mounted in src/app.js — it is the single
// source of truth for the permission matrix.
export const MODULES = {
  USERS: "users",
  ROLES: "roles",
  PATIENTS: "patients",
  CASES: "cases",
  THERAPY_PLANS: "therapy_plans",
  SESSIONS: "sessions",
  PROGRESS_REPORTS: "progress_reports",
  FEEDBACK: "feedback",
  RATINGS: "ratings",
  NOTIFICATIONS: "notifications",
  AUDIT: "audit",
  DASHBOARD: "dashboard",
  MASTERS: "masters",
  REPORT_TEMPLATES: "report_templates",
  CHAT: "chat",
  APPOINTMENTS: "appointments",
};

export const MODULE_LIST = Object.values(MODULES);

const perm = (canView = false, canCreate = false, canEdit = false, canDelete = false) => ({
  canView,
  canCreate,
  canEdit,
  canDelete,
});

const NONE = perm();
const VIEW = perm(true);
const FULL = perm(true, true, true, true);
const NO_DELETE = perm(true, true, true, false);
const VIEW_EDIT = perm(true, false, true, false);
// Chat: everyone can read and send (create = send / upload). Edit/delete are unused.
const CHAT = perm(true, true, false, false);

// Default permission matrix applied when an institute is created.
const MATRIX = {
  ADMIN: Object.fromEntries(MODULE_LIST.map((m) => [m, FULL])),

  // Registers patients/cases and allocates cases to therapists + supervisors.
  COORDINATOR: {
    users: VIEW,
    roles: VIEW,
    patients: NO_DELETE,
    cases: NO_DELETE,
    therapy_plans: VIEW,
    sessions: VIEW,
    progress_reports: VIEW,
    feedback: VIEW,
    ratings: VIEW,
    notifications: VIEW_EDIT,
    audit: NONE,
    dashboard: VIEW,
    masters: NO_DELETE,
    report_templates: VIEW,
    chat: CHAT,
    appointments: NO_DELETE,
  },

  // Reviews plans + reports, gives feedback and clinical ratings.
  SUPERVISOR: {
    users: VIEW,
    roles: NONE,
    patients: VIEW,
    cases: VIEW_EDIT,
    therapy_plans: VIEW_EDIT,
    sessions: VIEW,
    progress_reports: VIEW_EDIT,
    feedback: NO_DELETE,
    ratings: NO_DELETE,
    notifications: VIEW_EDIT,
    audit: NONE,
    dashboard: VIEW,
    masters: VIEW,
    report_templates: NO_DELETE,
    chat: CHAT,
    appointments: VIEW,
  },

  // (Student) therapist: writes plans, logs sessions, writes progress reports.
  THERAPIST: {
    users: NONE,
    roles: NONE,
    patients: VIEW,
    cases: VIEW,
    therapy_plans: NO_DELETE,
    sessions: NO_DELETE,
    progress_reports: NO_DELETE,
    feedback: VIEW,
    ratings: VIEW,
    notifications: VIEW_EDIT,
    audit: NONE,
    dashboard: VIEW,
    masters: VIEW,
    report_templates: VIEW,
    chat: CHAT,
    appointments: NO_DELETE,
  },
};

export function defaultPermissionsForRole(roleCode) {
  const row = MATRIX[roleCode] || {};
  return MODULE_LIST.map((module) => ({ module, ...(row[module] || NONE) }));
}
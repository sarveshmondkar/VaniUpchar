// Mirrors src/constants/modules.js on the backend — single source of
// truth for which module keys exist across the permission matrix / nav.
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
  MASTERS: 'MASTERS',
  REPORT_TEMPLATES: 'REPORT_TEMPLATES',
};

export const ROLE_CODES = {
  ADMIN: "ADMIN",
  COORDINATOR: "COORDINATOR",
  SUPERVISOR: "SUPERVISOR",
  THERAPIST: "THERAPIST",
};

export const CASE_STATUSES = ["REGISTERED", "ALLOCATED", "ACTIVE", "IMPROVED", "DISCONTINUED"];
export const CASE_TYPES = ["ARTICULATION", "FLUENCY", "LANGUAGE", "VOICE", "HEARING", "APHASIA", "AUTISM_SPEECH", "OTHER"];
export const PRIORITIES = ["LOW", "MEDIUM", "HIGH"];
export const GENDERS = ["MALE", "FEMALE", "OTHER"];
export const SESSION_STATUSES = ["COMPLETED", "CANCELLED", "MISSED"];
export const REPORT_RECOMMENDATIONS = ["CONTINUE", "MODIFY_PLAN", "DISCHARGE", "REFER"];
export const FEEDBACK_ENTITY_TYPES = ["GENERAL", "PLAN", "REPORT", "SESSION"];

// A progress report becomes due after this many completed sessions (SIH1714).
export const REPORT_SESSION_THRESHOLD = 10;

export const CASE_STATUS_COLORS = {
  REGISTERED: "bg-slate-100 text-slate-700 border-slate-200",
  ALLOCATED: "bg-violet-100 text-violet-800 border-violet-200",
  ACTIVE: "bg-teal-100 text-teal-800 border-teal-200",
  IMPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  DISCONTINUED: "bg-rose-100 text-rose-700 border-rose-200",
};

export const PLAN_STATUS_COLORS = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  SUBMITTED: "bg-sky-100 text-sky-800 border-sky-200",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  CHANGES_REQUESTED: "bg-amber-100 text-amber-800 border-amber-200",
};

export const REPORT_STATUS_COLORS = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  SUBMITTED: "bg-sky-100 text-sky-800 border-sky-200",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  RETURNED: "bg-amber-100 text-amber-800 border-amber-200",
};

export const SESSION_STATUS_COLORS = {
  COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  CANCELLED: "bg-slate-100 text-slate-700 border-slate-200",
  MISSED: "bg-rose-100 text-rose-700 border-rose-200",
};

export const PRIORITY_COLORS = {
  LOW: "bg-slate-100 text-slate-700 border-slate-200",
  MEDIUM: "bg-sky-100 text-sky-800 border-sky-200",
  HIGH: "bg-orange-100 text-orange-800 border-orange-200",
};

export const ROLE_COLORS = {
  ADMIN: "bg-primary/10 text-primary border-primary/20",
  COORDINATOR: "bg-violet-100 text-violet-800 border-violet-200",
  SUPERVISOR: "bg-orange-100 text-orange-800 border-orange-200",
  THERAPIST: "bg-teal-100 text-teal-800 border-teal-200",
};

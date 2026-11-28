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
  MASTERS: "masters",
  REPORT_TEMPLATES: "report_templates",
  CHAT: "chat",
  APPOINTMENTS: "appointments",
};

export const MODULE_LIST = Object.values(MODULES);

export const MODULE_LABELS = {
  users: "Staff",
  roles: "Roles & permissions",
  patients: "Patients",
  cases: "Cases",
  therapy_plans: "Therapy plans",
  sessions: "Sessions",
  progress_reports: "Progress reports",
  feedback: "Feedback",
  ratings: "Clinical ratings",
  notifications: "Notifications",
  audit: "Audit log",
  dashboard: "Dashboard",
  masters: "Masters",
  report_templates: "Report templates",
  chat: "Chat",
  appointments: "Appointments",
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
export const HEARING_STATUSES = ["NORMAL", "MILD_LOSS", "SIGNIFICANT_LOSS", "HEARING_AID", "COCHLEAR_IMPLANT", "NOT_TESTED"];
export const SESSION_STATUSES = ["COMPLETED", "CANCELLED", "MISSED"];
// Level of clinician support (cueing) needed for a response.
export const CUE_LEVELS = ["INDEPENDENT", "MINIMAL", "MODERATE", "MAXIMAL"];
export const REPORT_RECOMMENDATIONS = ["CONTINUE", "MODIFY_PLAN", "DISCHARGE", "REFER"];
export const FEEDBACK_ENTITY_TYPES = ["GENERAL", "PLAN", "REPORT", "SESSION"];

// Clinical rating criteria; keys match the API. Each institute weights them (Settings → Institute rules).
export const RATING_CRITERIA = [
  { key: "planningScore", label: "Therapy planning", hint: "Quality of goals and activities" },
  { key: "sessionHandlingScore", label: "Session handling", hint: "Delivery and management of sessions" },
  { key: "documentationScore", label: "Documentation", hint: "Timeliness and quality of notes and reports" },
  { key: "patientRapportScore", label: "Patient rapport", hint: "Engagement with patient and caregivers" },
  { key: "professionalismScore", label: "Professionalism", hint: "Punctuality, receptiveness to feedback" },
];

export const CASE_STATUS_COLORS = {
  REGISTERED: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-500/20 dark:text-slate-300 dark:border-slate-500/30",
  ALLOCATED: "bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30",
  ACTIVE: "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30",
  IMPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  DISCONTINUED: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
};

export const PLAN_STATUS_COLORS = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-500/20 dark:text-slate-300 dark:border-slate-500/30",
  SUBMITTED: "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  CHANGES_REQUESTED: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
};

export const REPORT_STATUS_COLORS = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-500/20 dark:text-slate-300 dark:border-slate-500/30",
  SUBMITTED: "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  RETURNED: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
};

export const APPOINTMENT_STATUS_COLORS = {
  SCHEDULED: "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
  COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  CANCELLED: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-500/20 dark:text-slate-300 dark:border-slate-500/30",
  MISSED: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
};

export const SESSION_STATUS_COLORS = {
  COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  CANCELLED: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-500/20 dark:text-slate-300 dark:border-slate-500/30",
  MISSED: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
};

export const PRIORITY_COLORS = {
  LOW: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-500/20 dark:text-slate-300 dark:border-slate-500/30",
  MEDIUM: "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
  HIGH: "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30",
};

export const ROLE_COLORS = {
  ADMIN: "bg-primary/10 text-primary border-primary/20",
  COORDINATOR: "bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30",
  SUPERVISOR: "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30",
  THERAPIST: "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30",
};
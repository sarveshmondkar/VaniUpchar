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

// Status tones. StatusBadge draws a neutral label with a small dot in the tone's colour,
// so status reads at a glance without a wall of coloured pills.
const TONE = {
  neutral: "bg-muted-foreground/50",
  info: "bg-info",
  active: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
};

export const CASE_STATUS_COLORS = {
  REGISTERED: TONE.neutral,
  ALLOCATED: TONE.info,
  ACTIVE: TONE.active,
  IMPROVED: TONE.success,
  DISCONTINUED: TONE.danger,
};

export const PLAN_STATUS_COLORS = {
  DRAFT: TONE.neutral,
  SUBMITTED: TONE.info,
  APPROVED: TONE.success,
  CHANGES_REQUESTED: TONE.warning,
};

export const REPORT_STATUS_COLORS = {
  DRAFT: TONE.neutral,
  SUBMITTED: TONE.info,
  APPROVED: TONE.success,
  RETURNED: TONE.warning,
};

export const APPOINTMENT_STATUS_COLORS = {
  SCHEDULED: TONE.info,
  COMPLETED: TONE.success,
  CANCELLED: TONE.neutral,
  MISSED: TONE.danger,
};

export const SESSION_STATUS_COLORS = {
  COMPLETED: TONE.success,
  CANCELLED: TONE.neutral,
  MISSED: TONE.danger,
};

export const PRIORITY_COLORS = {
  LOW: TONE.neutral,
  MEDIUM: TONE.info,
  HIGH: TONE.warning,
};

// Roles are not a status: they share one neutral tone.
export const ROLE_COLORS = {
  ADMIN: TONE.active,
  COORDINATOR: TONE.neutral,
  SUPERVISOR: TONE.neutral,
  THERAPIST: TONE.neutral,
};

// Fixed value sets. Status
// columns are plain strings and these lists are enforced by Zod in
// src/modules/*/*.validation.js.

export const CASE_STATUS = {
  REGISTERED: "REGISTERED", // case created, not yet allocated
  ALLOCATED: "ALLOCATED", // therapist + supervisor assigned
  ACTIVE: "ACTIVE", // therapy plan approved, sessions running
  IMPROVED: "IMPROVED", // closed — case completely improved
  DISCONTINUED: "DISCONTINUED", // closed — discontinued for some reason
};
export const CASE_STATUS_LIST = Object.values(CASE_STATUS);
export const CLOSED_CASE_STATUSES = [CASE_STATUS.IMPROVED, CASE_STATUS.DISCONTINUED];

export const CASE_TYPES = ["ARTICULATION", "FLUENCY", "LANGUAGE", "VOICE", "HEARING", "APHASIA", "AUTISM_SPEECH", "OTHER"];
export const PRIORITIES = ["LOW", "MEDIUM", "HIGH"];
export const GENDERS = ["MALE", "FEMALE", "OTHER"];
export const HEARING_STATUSES = ["NORMAL", "MILD_LOSS", "SIGNIFICANT_LOSS", "HEARING_AID", "COCHLEAR_IMPLANT", "NOT_TESTED"];

// Therapy plan + progress report review workflow.
export const PLAN_STATUS = {
  DRAFT: "DRAFT",
  SUBMITTED: "SUBMITTED",
  APPROVED: "APPROVED",
  CHANGES_REQUESTED: "CHANGES_REQUESTED",
};
export const REPORT_STATUS = {
  DRAFT: "DRAFT",
  SUBMITTED: "SUBMITTED",
  APPROVED: "APPROVED",
  RETURNED: "RETURNED",
};

// Clinical rating criteria (ClinicalRating columns). Each institute weights them for the overall score.
export const RATING_CRITERIA = ["planningScore", "sessionHandlingScore", "documentationScore", "patientRapportScore", "professionalismScore"];

export const GOAL_TYPES = ["SHORT_TERM", "LONG_TERM"];
// Level of clinician support (cueing) needed for a response.
export const CUE_LEVELS = ["INDEPENDENT", "MINIMAL", "MODERATE", "MAXIMAL"];
export const SESSION_STATUS = ["COMPLETED", "CANCELLED", "MISSED"];
export const APPOINTMENT_STATUS = ["SCHEDULED", "COMPLETED", "MISSED", "CANCELLED"];
// Days a submitted plan/report may wait for supervisor review before it is flagged overdue.
export const REVIEW_SLA_DAYS = 3;
export const REPORT_RECOMMENDATIONS = ["CONTINUE", "MODIFY_PLAN", "DISCHARGE", "REFER"];
export const FEEDBACK_ENTITY_TYPES = ["PLAN", "REPORT", "SESSION", "GENERAL"];

// A therapist can have only one plan / report "in flight" at a time.
export const OPEN_PLAN_STATUSES = [PLAN_STATUS.DRAFT, PLAN_STATUS.SUBMITTED, PLAN_STATUS.CHANGES_REQUESTED];
export const OPEN_REPORT_STATUSES = [REPORT_STATUS.DRAFT, REPORT_STATUS.SUBMITTED, REPORT_STATUS.RETURNED];

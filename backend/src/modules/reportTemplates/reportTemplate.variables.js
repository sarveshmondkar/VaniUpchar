// Placeholders usable inside a section's default text, e.g. "{{patient_name}}".
export const TEMPLATE_VARIABLES = [
  { key: 'patient_name', description: "Patient's full name" },
  { key: 'patient_code', description: 'Patient code, e.g. PT-0001' },
  { key: 'patient_age', description: "Patient's age in years (if date of birth is known)" },
  { key: 'case_number', description: 'Case number, e.g. CS-2026-0001' },
  { key: 'case_type', description: 'Case type, e.g. Fluency' },
  { key: 'diagnosis', description: 'Diagnosis recorded on the case' },
  { key: 'chief_complaint', description: 'Chief complaint recorded on the case' },
  { key: 'therapist_name', description: 'Allocated therapist' },
  { key: 'supervisor_name', description: 'Supervisor of the case' },
  { key: 'report_number', description: 'Number of this progress report' },
  { key: 'from_session', description: 'First session covered by the report' },
  { key: 'to_session', description: 'Last session covered by the report' },
  { key: 'session_count', description: 'Completed sessions covered' },
  { key: 'goals_list', description: 'Goals of the approved therapy plan, one per line' },
  { key: 'goal_outcomes', description: 'Per-goal accuracy from session data (first → latest, average, target met)' },
  { key: 'today', description: "Today's date" },
];

export function renderText(text, vars) {
  if (!text) return '';
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) => (key in vars ? String(vars[key] ?? '') : match));
}
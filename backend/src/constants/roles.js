// System-seeded roles, decreasing privilege via `rank` (lower = higher privilege).
export const SYSTEM_ROLES = [
  { code: "ADMIN", name: "Admin", rank: 0, isSystem: true },
  { code: "COORDINATOR", name: "Coordinator", rank: 10, isSystem: true },
  { code: "SUPERVISOR", name: "Supervisor", rank: 20, isSystem: true },
  { code: "THERAPIST", name: "Therapist", rank: 30, isSystem: true },
];

export const ADMIN_ROLE_CODE = "ADMIN";
export const COORDINATOR_ROLE_CODE = "COORDINATOR";
export const SUPERVISOR_ROLE_CODE = "SUPERVISOR";
export const THERAPIST_ROLE_CODE = "THERAPIST";

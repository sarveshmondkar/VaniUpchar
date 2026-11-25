import { Navigate } from "react-router-dom";
import { usePermission } from "@/hooks/usePermission";
import { MODULES } from "@/constants/modules";
import Dashboard from "@/pages/dashboard/Dashboard";

// Where each section lives, in the order a user is most likely to want it.
const LANDING = [
  [MODULES.CASES, "/cases"],
  [MODULES.PATIENTS, "/patients"],
  [MODULES.THERAPY_PLANS, "/plans"],
  [MODULES.SESSIONS, "/sessions"],
  [MODULES.PROGRESS_REPORTS, "/reports"],
  [MODULES.FEEDBACK, "/feedback"],
  [MODULES.CHAT, "/chat"],
];

// "/" shows the dashboard. If an admin removed the dashboard permission from this
// role, send the user to the first section they can open instead of a dead end.
export default function HomeRoute() {
  const { can } = usePermission();
  if (can(MODULES.DASHBOARD, "view")) return <Dashboard />;
  const target = LANDING.find(([module]) => can(module, "view"));
  return <Navigate to={target ? target[1] : "/notifications"} replace />;
}
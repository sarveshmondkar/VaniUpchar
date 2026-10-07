import { Navigate } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { usePermission } from "@/hooks/usePermission";
import EmptyState from "@/components/common/EmptyState";

// Wraps a page element and enforces a module+action permission. Renders a
// friendly "not permitted" state instead of a hard redirect, since the
// person is still authenticated — they simply lack this module's access.
export default function PermissionGuard({ module, action = "view", children }) {
  const { can, user } = usePermission();
  if (!user) return <Navigate to="/login" replace />;
  if (!can(module, action)) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="You don't have access to this section"
        description="Ask your institute administrator to grant you permission for this module."
      />
    );
  }
  return children;
}

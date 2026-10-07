import { useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { ROLE_CODES } from "@/constants/modules";

const ACTION_FIELD = {
  view: "canView",
  create: "canCreate",
  edit: "canEdit",
  delete: "canDelete",
};

// Mirrors src/middlewares/rbac.middleware.js on the backend: the admin role
// (rank 0) always passes, everyone else is checked against the role's matrix.
export function usePermission() {
  const { user } = useAuth();

  const can = useCallback(
    (moduleName, action) => {
      if (!user) return false;
      if (user.role?.rank === 0) return true;
      const rolePerm = user.role?.permissions?.find((p) => p.module === moduleName);
      return rolePerm ? !!rolePerm[ACTION_FIELD[action]] : false;
    },
    [user]
  );

  const code = user?.role?.code;
  return {
    can,
    user,
    roleCode: code,
    isAdmin: code === ROLE_CODES.ADMIN,
    isCoordinator: code === ROLE_CODES.COORDINATOR,
    isSupervisor: code === ROLE_CODES.SUPERVISOR,
    isTherapist: code === ROLE_CODES.THERAPIST,
  };
}

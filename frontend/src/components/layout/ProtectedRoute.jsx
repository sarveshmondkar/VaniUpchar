import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import Loader from "@/components/common/Loader";
import Landing from "@/pages/landing/Landing";
import ForcePasswordChange from "@/pages/auth/ForcePasswordChange";

export default function ProtectedRoute() {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader label="Loading your workspace…" />
      </div>
    );
  }

  if (!user) {
    // Visitors get the public landing page at "/"; any other app page asks them to sign in.
    if (location.pathname === "/") return <Landing />;
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // The API refuses everything else until a temporary password is replaced.
  if (user.mustChangePassword) return <ForcePasswordChange />;

  return <Outlet />;
}

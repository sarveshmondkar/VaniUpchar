import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "@/components/layout/Sidebar";
import Topbar from "@/components/layout/Topbar";
import { useLiveNotifications } from "@/hooks/useLiveNotifications";
import { ChatProvider } from "@/context/ChatContext";

const TITLES = [
  { match: /^\/$/, title: "Dashboard" },
  { match: /^\/patients/, title: "Patients" },
  { match: /^\/cases/, title: "Cases" },
  { match: /^\/plans/, title: "Therapy Plans" },
  { match: /^\/sessions/, title: "Sessions" },
  { match: /^\/appointments/, title: "Appointments" },
  { match: /^\/reports/, title: "Progress Reports" },
  { match: /^\/feedback/, title: "Feedback & Ratings" },
  { match: /^\/users/, title: "Staff" },
  { match: /^\/roles/, title: "Roles & Permissions" },
  { match: /^\/masters/, title: "Masters" },
  { match: /^\/report-templates/, title: "Report Templates" },
  { match: /^\/audit-logs/, title: "Audit Log" },
  { match: /^\/notifications/, title: "Notifications" },
  { match: /^\/chat/, title: "Chat" },
  { match: /^\/settings\/institute/, title: "Institute rules" },
  { match: /^\/settings/, title: "My Profile" },
];

function useTitle(pathname) {
  return TITLES.find((t) => t.match.test(pathname))?.title || "VaniUpchar";
}

function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const title = useTitle(location.pathname);
  useLiveNotifications();

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background print:block print:h-auto print:overflow-visible">
      <div className="hidden lg:block print:hidden">
        <Sidebar />
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-50">
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenuClick={() => setMobileOpen(true)} title={title} />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 print:overflow-visible print:p-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

// ChatProvider owns the Socket.IO connection (presence, chat events), so it wraps the whole shell.
export default function AppLayout() {
  return (
    <ChatProvider>
      <AppShell />
    </ChatProvider>
  );
}
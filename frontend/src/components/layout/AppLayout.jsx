import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "@/components/layout/Sidebar";
import Topbar from "@/components/layout/Topbar";
import { useLiveNotifications } from "@/hooks/useLiveNotifications";
import { ChatProvider } from "@/context/ChatContext";

const TITLES = [
  { match: /^\/$/, title: "Dashboard" },
  { match: /^\/patients/, title: "Patients" },
  { match: /^\/cases/, title: "Cases" },
  { match: /^\/plans/, title: "Therapy plans" },
  { match: /^\/sessions/, title: "Sessions" },
  { match: /^\/appointments/, title: "Appointments" },
  { match: /^\/reports/, title: "Progress reports" },
  { match: /^\/feedback/, title: "Feedback & ratings" },
  { match: /^\/users/, title: "Staff" },
  { match: /^\/roles/, title: "Roles & permissions" },
  { match: /^\/masters/, title: "Masters" },
  { match: /^\/report-templates/, title: "Report templates" },
  { match: /^\/audit-logs/, title: "Audit log" },
  { match: /^\/notifications/, title: "Notifications" },
  { match: /^\/chat/, title: "Chat" },
  { match: /^\/settings\/institute/, title: "Institute rules" },
  { match: /^\/settings/, title: "My profile" },
];

function useTitle(pathname) {
  return TITLES.find((t) => t.match.test(pathname))?.title || "VaniUpchar";
}

function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const title = useTitle(location.pathname);
  const fullBleed = location.pathname.startsWith("/chat");
  useLiveNotifications();

  useEffect(() => {
    document.title = `${title} · VaniUpchar`;
  }, [title]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (e) => e.key === "Escape" && setMobileOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background print:block print:h-auto print:overflow-visible">
      <div className="hidden lg:block print:hidden">
        <Sidebar />
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/40 animate-in fade-in-0" onClick={() => setMobileOpen(false)} />
          <div className="relative z-50 shadow-pop animate-in slide-in-from-left-4 duration-150">
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenuClick={() => setMobileOpen(true)} title={title} />
        <main className="flex-1 overflow-y-auto scrollbar-thin print:overflow-visible">
          <div className={fullBleed ? "h-full" : "mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:p-0"}>
            <Outlet />
          </div>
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

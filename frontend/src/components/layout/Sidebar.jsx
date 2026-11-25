import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  UserRound,
  FolderHeart,
  ClipboardList,
  Mic2,
  FileText,
  MessageSquareHeart,
  ScrollText,
  Bell,
  AudioLines,
  FileSpreadsheet,
  ShieldCheck,
  Database,
  MessagesSquare, CalendarDays } from "lucide-react";
import { usePermission } from "@/hooks/usePermission";
import { MODULES } from "@/constants/modules";
import { cn } from "@/lib/utils";
import { useChat } from "@/context/ChatContext";

const NAV_GROUPS = [
  {
    label: "Overview",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard, module: MODULES.DASHBOARD },
      { to: "/chat", label: "Chat", icon: MessagesSquare, module: MODULES.CHAT, badge: "chat" },
      { to: "/notifications", label: "Notifications", icon: Bell },
    ],
  },
  {
    label: "Clinical",
    items: [
      { to: "/patients", label: "Patients", icon: UserRound, module: MODULES.PATIENTS },
      { to: "/cases", label: "Cases", icon: FolderHeart, module: MODULES.CASES },
      { to: "/plans", label: "Therapy Plans", icon: ClipboardList, module: MODULES.THERAPY_PLANS },
      { to: "/appointments", label: "Appointments", icon: CalendarDays, module: MODULES.APPOINTMENTS },
      { to: "/sessions", label: "Sessions", icon: Mic2, module: MODULES.SESSIONS },
      { to: "/reports", label: "Progress Reports", icon: FileText, module: MODULES.PROGRESS_REPORTS },
      { to: "/report-templates", label: "Report Templates", icon: FileSpreadsheet, module: MODULES.REPORT_TEMPLATES },
    ],
  },
  {
    label: "Evaluation",
    items: [{ to: "/feedback", label: "Feedback & Ratings", icon: MessageSquareHeart, module: MODULES.FEEDBACK }],
  },
  {
    label: "Administration",
    items: [
      { to: "/users", label: "Staff", icon: Users, module: MODULES.USERS },
      { to: "/roles", label: "Roles & Permissions", icon: ShieldCheck, module: MODULES.ROLES },
      { to: "/audit-logs", label: "Audit Log", icon: ScrollText, module: MODULES.AUDIT },
      { label: 'Masters', to: '/masters', icon: Database, module: MODULES.MASTERS },
    ],
  },
];

export default function Sidebar({ onNavigate }) {
  const { can } = usePermission();
  const { unreadTotal } = useChat();

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-border bg-card">
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-card">
          <AudioLines className="h-5 w-5" />
        </div>
        <div>
          <p className="text-lg font-extrabold leading-none tracking-tight text-primary">VaniUpchar</p>
          <p className="mt-1 text-[11px] font-medium text-muted-foreground">वाणी उपचार · Speech Therapy</p>
        </div>
      </div>

      <nav className="min-h-0 flex-1 space-y-6 overflow-y-auto px-3 pb-6 pt-2 scrollbar-thin">
        {NAV_GROUPS.map((group) => {
          const items = Array.isArray(group.items) ? group.items : [group];
          const visibleItems = items.filter((item) => !item.module || can(item.module, "view"));
          if (!visibleItems.length) return null;

          if (!Array.isArray(group.items)) {
            return (
              <div key={group.to} className="space-y-0.5">
                {visibleItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === "/"}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive ? <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent" /> : null}
                        <item.icon className="h-4 w-4 shrink-0" />
                        {item.label}
                        {item.badge === "chat" && unreadTotal > 0 ? (
                          <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-accent-foreground">
                            {unreadTotal > 99 ? "99+" : unreadTotal}
                          </span>
                        ) : null}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            );
          }

          return (
            <div key={group.label}>
              <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/70">{group.label}</p>
              <div className="space-y-0.5">
                {visibleItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === "/"}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive ? <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent" /> : null}
                        <item.icon className="h-4 w-4 shrink-0" />
                        {item.label}
                        {item.badge === "chat" && unreadTotal > 0 ? (
                          <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-accent-foreground">
                            {unreadTotal > 99 ? "99+" : unreadTotal}
                          </span>
                        ) : null}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-border px-5 py-4 text-[11px] text-muted-foreground">SIH 2024 · PS 1714 · v1.0</div>
    </aside>
  );
}
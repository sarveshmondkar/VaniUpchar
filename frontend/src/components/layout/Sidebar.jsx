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
  FileSpreadsheet,
  ShieldCheck,
  Database,
  MessagesSquare,
  CalendarDays,
  SlidersHorizontal,
} from "lucide-react";
import { usePermission } from "@/hooks/usePermission";
import { MODULES } from "@/constants/modules";
import { cn } from "@/lib/utils";
import { useChat } from "@/context/ChatContext";
import BrandMark from "@/components/layout/BrandMark";

const NAV_GROUPS = [
  {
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
      { to: "/appointments", label: "Appointments", icon: CalendarDays, module: MODULES.APPOINTMENTS },
      { to: "/plans", label: "Therapy plans", icon: ClipboardList, module: MODULES.THERAPY_PLANS },
      { to: "/sessions", label: "Sessions", icon: Mic2, module: MODULES.SESSIONS },
      { to: "/reports", label: "Progress reports", icon: FileText, module: MODULES.PROGRESS_REPORTS },
    ],
  },
  {
    label: "Supervision",
    items: [{ to: "/feedback", label: "Feedback & ratings", icon: MessageSquareHeart, module: MODULES.FEEDBACK }],
  },
  {
    label: "Administration",
    items: [
      { to: "/users", label: "Staff", icon: Users, module: MODULES.USERS },
      { to: "/roles", label: "Roles & permissions", icon: ShieldCheck, module: MODULES.ROLES },
      { to: "/report-templates", label: "Report templates", icon: FileSpreadsheet, module: MODULES.REPORT_TEMPLATES },
      { to: "/masters", label: "Masters", icon: Database, module: MODULES.MASTERS },
      { to: "/settings/institute", label: "Institute rules", icon: SlidersHorizontal, adminOnly: true },
      { to: "/audit-logs", label: "Audit log", icon: ScrollText, module: MODULES.AUDIT },
    ],
  },
];

function NavItem({ item, onNavigate, unread }) {
  return (
    <NavLink
      to={item.to}
      end={item.to === "/"}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          "flex h-8 items-center gap-2.5 rounded-md px-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isActive ? "bg-secondary font-medium text-foreground" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
        )
      }
    >
      {({ isActive }) => (
        <>
          <item.icon className={cn("h-4 w-4 shrink-0", isActive && "text-primary")} strokeWidth={1.75} />
          <span className="truncate">{item.label}</span>
          {item.badge === "chat" && unread > 0 ? (
            <span className="ml-auto rounded bg-accent px-1.5 font-mono text-[11px] font-medium leading-4 text-accent-foreground" aria-label={`${unread} unread`}>
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </>
      )}
    </NavLink>
  );
}

export default function Sidebar({ onNavigate }) {
  const { can, isAdmin } = usePermission();
  const { unreadTotal } = useChat();

  return (
    <aside className="flex h-full w-60 shrink-0 flex-col border-r border-border bg-card">
      <div className="flex h-14 items-center px-4">
        <BrandMark />
      </div>

      <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto px-2 pb-4 pt-2 scrollbar-thin">
        {NAV_GROUPS.map((group, i) => {
          const visible = group.items.filter((item) => (item.adminOnly ? isAdmin : !item.module || can(item.module, "view")));
          if (!visible.length) return null;
          return (
            <div key={group.label || i} className={cn(i > 0 && "mt-6")}>
              {group.label ? <p className="mb-1 px-2 text-xs text-muted-foreground">{group.label}</p> : null}
              <div className="space-y-0.5">
                {visible.map((item) => (
                  <NavItem key={item.to} item={item} onNavigate={onNavigate} unread={unreadTotal} />
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      <p className="border-t border-border px-4 py-3 font-mono text-[11px] text-muted-foreground">SIH 2024 · PS 1714 · v1.0</p>
    </aside>
  );
}

import { useNavigate } from "react-router-dom";
import { Menu, LogOut, UserRound, ChevronDown, Sun, Moon, SlidersHorizontal } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from '@/context/ThemeContext';
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import NotificationBell from "@/components/layout/NotificationBell";
import { initials } from "@/lib/utils";

export default function Topbar({ onMenuClick, title }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 print:hidden items-center justify-between border-b border-border bg-card/90 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenuClick} aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </Button>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{user?.institute?.name}</p>
          <h2 className="text-lg font-bold leading-tight text-primary">{title}</h2>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <NotificationBell />
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? (
            <Sun className="h-5 w-5 text-amber-400 transition-transform" />
          ) : (
            <Moon className="h-5 w-5 text-slate-700 transition-transform" />
          )}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="gap-2 px-2">
              <Avatar className="h-8 w-8">
                <AvatarFallback>{initials(user?.name || "U")}</AvatarFallback>
              </Avatar>
              <span className="hidden text-left sm:block">
                <span className="block text-sm font-semibold leading-tight">{user?.name}</span>
                <span className="block text-xs leading-tight text-muted-foreground">{user?.role?.name}</span>
              </span>
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>{user?.email}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate("/settings/profile")}>
              <UserRound className="h-4 w-4" /> My Profile
            </DropdownMenuItem>
            {user?.role?.code === "ADMIN" && (
              <DropdownMenuItem onClick={() => navigate("/settings/institute")}>
                <SlidersHorizontal className="h-4 w-4" /> Institute rules
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
              <LogOut className="h-4 w-4" /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

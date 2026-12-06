import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { notificationsApi } from "@/api/notifications.api";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { cn, formatDateTime } from "@/lib/utils";
import EmptyState from "@/components/common/EmptyState";

export default function NotificationBell() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // New items arrive live over Socket.IO (see useLiveNotifications); polling is only a safety net.
  const { data } = useQuery({
    queryKey: ["notifications", "bell"],
    queryFn: () => notificationsApi.list({ pageSize: 8 }),
    refetchInterval: 120_000,
  });

  const markAllMutation = useMutation({
    mutationFn: notificationsApi.markAllAsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const markOneMutation = useMutation({
    mutationFn: notificationsApi.markAsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const items = data?.data || [];
  const unreadCount = data?.meta?.unreadCount || 0;

  function open(n) {
    if (!n.isRead) markOneMutation.mutate(n.id);
    if (n.link) navigate(n.link);
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}>
          <Bell className="h-[18px] w-[18px] text-muted-foreground" />
          {unreadCount > 0 && (
            <span className="absolute right-1 top-1 min-w-4 rounded bg-accent px-1 font-mono text-[10px] font-medium leading-4 text-accent-foreground">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-4 py-3">
          <p className="text-sm font-semibold">Notifications</p>
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => markAllMutation.mutate()}>
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </Button>
          )}
        </div>
        <Separator />
        <div className="max-h-80 overflow-y-auto scrollbar-thin">
          {!items.length ? (
            <EmptyState title="All caught up" description="No new notifications" className="border-0 py-8" />
          ) : (
            items.map((n) => (
              <button
                key={n.id}
                onClick={() => open(n)}
                className={cn("relative flex w-full flex-col gap-0.5 border-b border-border py-3 pl-7 pr-4 text-left text-sm transition-colors last:border-0 hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none", n.isRead && "text-muted-foreground")}
              >
                {!n.isRead ? <span className="absolute left-3 top-[18px] h-1.5 w-1.5 rounded-full bg-accent" aria-label="Unread" /> : null}
                <span className={cn("font-medium", n.isRead ? "text-muted-foreground" : "text-foreground")}>{n.title}</span>
                {n.message ? <span className="text-xs text-muted-foreground">{n.message}</span> : null}
                <span className="mt-0.5 text-xs tabular-nums text-muted-foreground">{formatDateTime(n.createdAt)}</span>
              </button>
            ))
          )}
        </div>
        <Separator />
        <Button variant="ghost" className="h-10 w-full rounded-t-none text-sm text-muted-foreground" onClick={() => navigate("/notifications")}>
          View all notifications
        </Button>
      </PopoverContent>
    </Popover>
  );
}

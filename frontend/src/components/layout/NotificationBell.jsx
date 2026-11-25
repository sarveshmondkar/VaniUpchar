import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { notificationsApi } from "@/api/notifications.api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <Badge variant="accent" className="absolute -right-1 -top-1 h-5 min-w-5 justify-center rounded-full px-1 text-[10px]">
              {unreadCount > 9 ? "9+" : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-4 py-3">
          <p className="font-semibold text-primary">Notifications</p>
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => markAllMutation.mutate()}>
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </Button>
          )}
        </div>
        <Separator />
        <div className="max-h-80 overflow-y-auto scrollbar-thin">
          {!items.length ? (
            <EmptyState title="You're all caught up" description="No new notifications." className="border-0 py-8" />
          ) : (
            items.map((n) => (
              <button
                key={n.id}
                onClick={() => open(n)}
                className={cn("flex w-full flex-col gap-0.5 border-b border-border px-4 py-3 text-left text-sm hover:bg-secondary/50", n.isRead ? "opacity-70" : "bg-primary/5")}
              >
                <span className="font-medium text-foreground">{n.title}</span>
                {n.message ? <span className="text-xs text-muted-foreground">{n.message}</span> : null}
                <span className="text-[11px] text-muted-foreground">{formatDateTime(n.createdAt)}</span>
              </button>
            ))
          )}
        </div>
        <Separator />
        <Button variant="ghost" className="w-full rounded-t-none text-xs" onClick={() => navigate("/notifications")}>
          View all notifications
        </Button>
      </PopoverContent>
    </Popover>
  );
}

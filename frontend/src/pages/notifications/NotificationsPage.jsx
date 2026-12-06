import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { notificationsApi } from "@/api/notifications.api";
import { useListState } from "@/hooks/useListState";
import PageHeader from "@/components/common/PageHeader";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import PaginationBar from "@/components/common/PaginationBar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn, formatDateTime } from "@/lib/utils";

export default function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { setPage, filters, setFilter, queryParams } = useListState({ isRead: "all" });

  const { data, isLoading } = useQuery({ queryKey: ["notifications", queryParams], queryFn: () => notificationsApi.list(queryParams) });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["notifications"] });
  const markAll = useMutation({ mutationFn: notificationsApi.markAllAsRead, onSuccess: invalidate });
  const markOne = useMutation({ mutationFn: notificationsApi.markAsRead, onSuccess: invalidate });

  const items = data?.data || [];
  const unread = data?.meta?.unreadCount || 0;

  function open(n) {
    if (!n.isRead) markOne.mutate(n.id);
    if (n.link) navigate(n.link);
  }

  return (
    <div>
      <PageHeader
        title="Notifications"
        description={unread ? `${unread} unread` : "You're all caught up."}
        actions={
          unread > 0 && (
            <Button variant="outline" onClick={() => markAll.mutate()}>
              <CheckCheck className="h-4 w-4" /> Mark all read
            </Button>
          )
        }
      />

      <div className="mb-4">
        <Select value={filters.isRead} onValueChange={(v) => setFilter("isRead", v)}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="false">Unread</SelectItem>
            <SelectItem value="true">Read</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <Loader />
      ) : !items.length ? (
        <EmptyState icon={Bell} title="No notifications" description="Case allocations, plan reviews and report reminders show up here" />
      ) : (
        <Card className="overflow-hidden">
          {items.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => open(n)}
              className="flex w-full items-start gap-3 border-b border-border px-5 py-4 text-left transition-colors last:border-0 hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
            >
              <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.isRead ? "bg-transparent" : "bg-accent")} aria-label={n.isRead ? undefined : "Unread"} />
              <span className="min-w-0 flex-1">
                <span className={cn("block text-sm", n.isRead ? "text-muted-foreground" : "font-medium text-foreground")}>{n.title}</span>
                {n.message ? <span className="mt-0.5 block text-sm text-muted-foreground">{n.message}</span> : null}
                <span className="mt-1 block text-xs tabular-nums text-muted-foreground">{formatDateTime(n.createdAt)}</span>
              </span>
            </button>
          ))}
          <PaginationBar pagination={data?.meta?.pagination} onPageChange={setPage} />
        </Card>
      )}
    </div>
  );
}

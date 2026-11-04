import { Bell, MessageSquare } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import SearchInput from "@/components/common/SearchInput";
import { Skeleton } from "@/components/ui/skeleton";
import EmptyState from "@/components/common/EmptyState";
import UserAvatar from "@/pages/chat/UserAvatar";
import { useChat } from "@/context/ChatContext";
import { cn } from "@/lib/utils";
import { listTime } from "@/lib/chat";

function UnreadBadge({ count }) {
  if (!count) return null;
  return (
    <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-accent-foreground">
      {count > 99 ? "99+" : count}
    </span>
  );
}

function Row({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={cn("flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left transition-colors hover:bg-secondary/60", active && "bg-primary/10")}
    >
      {children}
    </button>
  );
}

export default function ConversationList({ tab, onTabChange, search, onSearch, conversations, users, loading, activeConversationId, onSelectConversation, onSelectUser }) {
  const { getPresence, typing, alertPermission, requestDesktopAlerts } = useChat();
  const q = search.trim().toLowerCase();

  const recent = (conversations || []).filter((c) => !q || c.peer.name.toLowerCase().includes(q));
  const everyone = (users || [])
    .filter((u) => !q || u.name.toLowerCase().includes(q) || u.role?.name?.toLowerCase().includes(q))
    .map((u) => ({ ...u, ...getPresence(u) }))
    .sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
  const onlineUsers = everyone.filter((u) => u.online);
  const offlineUsers = everyone.filter((u) => !u.online);

  const userRow = (u) => (
    <Row key={u.id} active={u.conversationId && u.conversationId === activeConversationId} onClick={() => onSelectUser(u)}>
      <UserAvatar user={u} online={u.online} />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{u.name}</p>
        <p className="truncate text-xs text-muted-foreground">{u.role?.name}</p>
      </div>
      <UnreadBadge count={u.unreadCount} />
    </Row>
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-3 border-b border-border p-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-primary">Messages</h3>
          {alertPermission === "default" ? (
            <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={requestDesktopAlerts} title="Get a desktop alert when a message arrives while this tab is in the background">
              <Bell className="h-3.5 w-3.5" /> Enable alerts
            </Button>
          ) : null}
        </div>
        <Tabs value={tab} onValueChange={onTabChange}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="recent">Recent</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>
        </Tabs>
        <SearchInput value={search} onChange={onSearch} placeholder="Search people…" className="sm:w-full" />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
        {loading ? (
          <div className="space-y-3 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : tab === "recent" ? (
          recent.length ? (
            recent.map((c) => {
              const p = { ...c.peer, ...getPresence(c.peer) };
              const isTyping = typing[c.id];
              return (
                <Row key={c.id} active={c.id === activeConversationId} onClick={() => onSelectConversation(c)}>
                  <UserAvatar user={p} online={p.online} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-foreground">{p.name}</p>
                      <span className="shrink-0 text-[11px] text-muted-foreground">{listTime(c.lastMessageAt)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className={cn("truncate text-xs", isTyping ? "font-medium text-primary" : c.unreadCount ? "font-medium text-foreground" : "text-muted-foreground")}>
                        {isTyping ? "typing…" : `${c.lastMessage?.senderId !== c.peer.id ? "You: " : ""}${c.lastMessage?.preview || ""}`}
                      </p>
                      <UnreadBadge count={c.unreadCount} />
                    </div>
                  </div>
                </Row>
              );
            })
          ) : (
            <EmptyState
              icon={MessageSquare}
              title={q ? "No matching chats" : "No conversations yet"}
              description={q ? undefined : "Open the All tab and pick someone to start chatting."}
              className="m-4 border-0"
            />
          )
        ) : everyone.length ? (
          <>
            {onlineUsers.length ? <p className="bg-secondary/40 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Online · {onlineUsers.length}</p> : null}
            {onlineUsers.map(userRow)}
            {offlineUsers.length ? <p className="bg-secondary/40 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Offline · {offlineUsers.length}</p> : null}
            {offlineUsers.map(userRow)}
          </>
        ) : (
          <EmptyState title="No one found" className="m-4 border-0" />
        )}
      </div>
    </div>
  );
}
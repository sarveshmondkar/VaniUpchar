import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Loader2, UploadCloud } from "lucide-react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { Skeleton } from "@/components/ui/skeleton";
import UserAvatar from "@/pages/chat/UserAvatar";
import MessageBubble from "@/pages/chat/MessageBubble";
import Composer from "@/pages/chat/Composer";
import { chatApi } from "@/api/chat.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import { useChat } from "@/context/ChatContext";
import { usePermission } from "@/hooks/usePermission";
import { MODULES } from "@/constants/modules";
import { dayLabel, lastSeenText } from "@/lib/chat";

// Rendered with key={conversationId}, so every conversation starts with fresh state.
export default function MessageThread({ conversationId, onBack }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { can } = usePermission();
  const { typing, getPresence, sendTyping } = useChat();
  const canSend = can(MODULES.CHAT, "create");

  const listRef = useRef(null);
  const composerRef = useRef(null);
  const stickToBottom = useRef(true);
  const prevHeight = useRef(null);
  const lastIdRef = useRef(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const { data: conversation, isError } = useQuery({ queryKey: ["chat", "conversation", conversationId], queryFn: () => chatApi.get(conversationId) });

  const messagesQuery = useInfiniteQuery({
    queryKey: ["chat", "messages", conversationId],
    queryFn: ({ pageParam }) => chatApi.messages(conversationId, { cursor: pageParam, limit: 30 }),
    initialPageParam: undefined,
    getNextPageParam: (last) => last.nextCursor || undefined,
  });

  const pages = messagesQuery.data?.pages;
  const messages = useMemo(() => (pages ? [...pages].reverse().flatMap((p) => p.items) : []), [pages]);
  const peerLastReadAt = pages?.[0]?.peerLastReadAt ? new Date(pages[0].peerLastReadAt).getTime() : 0;

  // Opening (or returning to) the conversation marks it read.
  const markRead = useCallback(() => {
    chatApi
      .markRead(conversationId)
      .then(() => ["unread", "conversations", "users"].forEach((k) => queryClient.invalidateQueries({ queryKey: ["chat", k] })))
      .then(() => queryClient.invalidateQueries({ queryKey: ["notifications"] }))
      .catch(() => {});
  }, [conversationId, queryClient]);

  useEffect(() => {
    markRead();
    const onVisible = () => {
      if (!document.hidden) markRead();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [markRead]);

  // Keep the scroll position sensible: stay at the bottom for new messages,
  // but don't jump when older messages are prepended.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (prevHeight.current != null) {
      el.scrollTop = el.scrollHeight - prevHeight.current;
      prevHeight.current = null;
      return;
    }
    const last = messages[messages.length - 1];
    if (!last || lastIdRef.current === last.id) return;
    if (lastIdRef.current === null || stickToBottom.current || last.senderId === user.id) el.scrollTop = el.scrollHeight;
    lastIdRef.current = last.id;
  }, [messages, user.id]);

  const onScroll = () => {
    const el = listRef.current;
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
  };
  const onMediaLoad = () => {
    const el = listRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  };
  const loadOlder = () => {
    prevHeight.current = listRef.current?.scrollHeight ?? null;
    messagesQuery.fetchNextPage();
  };

  const sendMutation = useMutation({
    mutationFn: (payload) => chatApi.send(conversationId, payload),
    onSuccess: () => {
      stickToBottom.current = true;
      ["messages", "conversations", "users"].forEach((k) => queryClient.invalidateQueries({ queryKey: ["chat", k] }));
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => chatApi.remove(id),
    onSuccess: () => {
      setToDelete(null);
      ["messages", "conversations"].forEach((k) => queryClient.invalidateQueries({ queryKey: ["chat", k] }));
    },
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  const peer = conversation?.peer;
  const presence = peer ? getPresence(peer) : { online: false };
  const isTyping = !!typing[conversationId];

  const dragProps = canSend
    ? {
        onDragEnter: (e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          dragDepth.current += 1;
          setDragging(true);
        },
        onDragOver: (e) => e.preventDefault(),
        onDragLeave: () => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDragging(false);
        },
        onDrop: (e) => {
          e.preventDefault();
          dragDepth.current = 0;
          setDragging(false);
          if (e.dataTransfer.files?.length) composerRef.current?.addFiles(e.dataTransfer.files);
        },
      }
    : {};

  if (isError) return <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">This conversation is not available.</div>;

  return (
    <div className="relative flex h-full min-h-0 flex-1 flex-col" {...dragProps}>
      <div className="flex items-center gap-3 border-b border-border bg-card px-4 py-3">
        <Button variant="ghost" size="icon" className="md:hidden" onClick={onBack} aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        {peer ? (
          <>
            <UserAvatar user={peer} online={presence.online} className="h-10 w-10" />
            <div className="min-w-0">
              <p className="truncate font-semibold text-foreground">{peer.name}</p>
              <p className={isTyping || presence.online ? "text-xs font-medium text-emerald-600 dark:text-emerald-400" : "text-xs text-muted-foreground"}>
                {isTyping ? "typing…" : presence.online ? "Online" : lastSeenText(presence.lastSeenAt)}
                {!isTyping && peer.role?.name ? <span className="text-muted-foreground"> · {peer.role.name}</span> : null}
              </p>
            </div>
          </>
        ) : (
          <Skeleton className="h-10 w-48" />
        )}
      </div>

      <div ref={listRef} onScroll={onScroll} className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-background/50 px-4 py-4 scrollbar-thin">
        {messagesQuery.isLoading ? (
          <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-2/3" />)}</div>
        ) : (
          <>
            {messagesQuery.hasNextPage ? (
              <div className="flex justify-center">
                <Button variant="outline" size="sm" onClick={loadOlder} disabled={messagesQuery.isFetchingNextPage}>
                  {messagesQuery.isFetchingNextPage ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
                  Load earlier messages
                </Button>
              </div>
            ) : null}
            {!messages.length ? <p className="py-10 text-center text-sm text-muted-foreground">No messages yet. Say hello 👋</p> : null}
            {messages.map((m, idx) => {
              const showDay = idx === 0 || dayLabel(messages[idx - 1].createdAt) !== dayLabel(m.createdAt);
              return (
                <Fragment key={m.id}>
                  {showDay ? (
                    <div className="flex justify-center py-1">
                      <span className="rounded-full bg-secondary px-3 py-0.5 text-[11px] font-medium text-muted-foreground">{dayLabel(m.createdAt)}</span>
                    </div>
                  ) : null}
                  <MessageBubble message={m} mine={m.senderId === user.id} read={new Date(m.createdAt).getTime() <= peerLastReadAt} onDelete={setToDelete} onMediaLoad={onMediaLoad} />
                </Fragment>
              );
            })}
            {isTyping ? <p className="text-xs italic text-muted-foreground">{peer?.name} is typing…</p> : null}
          </>
        )}
      </div>

      {canSend ? (
        <Composer ref={composerRef} sending={sendMutation.isPending} onSend={(payload) => sendMutation.mutateAsync(payload)} onTyping={(t) => sendTyping(conversationId, t)} />
      ) : (
        <p className="border-t border-border p-3 text-center text-xs text-muted-foreground">You don't have permission to send messages.</p>
      )}

      {dragging ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-primary bg-card/90 text-primary">
          <UploadCloud className="h-10 w-10" />
          <p className="font-medium">Drop files to attach</p>
        </div>
      ) : null}

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Delete this message?"
        description="It will be removed for both of you."
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate(toDelete.id)}
      />
    </div>
  );
}
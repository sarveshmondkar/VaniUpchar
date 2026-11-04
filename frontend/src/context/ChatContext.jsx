import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { chatApi } from "@/api/chat.api";
import { connectSocket, disconnectSocket } from "@/lib/socket";
import { useAuth } from "@/context/AuthContext";
import { usePermission } from "@/hooks/usePermission";
import { MODULES } from "@/constants/modules";

const ChatContext = createContext(null);

// Owns the shared Socket.IO connection for the signed-in session and turns its
// events into: live presence (online / offline), typing indicators, query
// refreshes, in-app toasts and browser (desktop) notifications.
export function ChatProvider({ children }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { can } = usePermission();
  const chatEnabled = can(MODULES.CHAT, "view");

  const [presence, setPresence] = useState({ ready: false, online: new Set(), lastSeen: {} });
  const [typing, setTyping] = useState({}); // conversationId -> true while the other person types
  const [alertPermission, setAlertPermission] = useState(typeof Notification === "undefined" ? "unsupported" : Notification.permission);

  const activeConversationRef = useRef(null);
  const navigateRef = useRef(navigate);
  const typingTimers = useRef({});
  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);

  const { data: unreadTotal = 0 } = useQuery({
    queryKey: ["chat", "unread"],
    queryFn: chatApi.unread,
    enabled: chatEnabled,
    refetchInterval: 120_000,
  });

  const myId = user?.id;
  useEffect(() => {
    if (!myId) return undefined;
    const socket = connectSocket();
    const invalidate = (...keys) => keys.forEach((k) => queryClient.invalidateQueries({ queryKey: k }));
    const refreshLists = () => invalidate(["chat", "conversations"], ["chat", "users"], ["chat", "unread"]);

    function stopTyping(conversationId) {
      clearTimeout(typingTimers.current[conversationId]);
      setTyping((t) => (t[conversationId] ? { ...t, [conversationId]: false } : t));
    }

    function onMessage(evt) {
      const { conversationId, message, sender, preview } = evt;
      refreshLists();
      invalidate(["chat", "messages", conversationId], ["chat", "conversation", conversationId]);
      if (message.senderId === myId) return; // my own message echoed to another tab
      stopTyping(conversationId);

      const viewing = activeConversationRef.current === conversationId && !document.hidden;
      if (viewing) {
        // Reading it right now — mark read straight away so no badge/notification lingers.
        chatApi
          .markRead(conversationId)
          .then(() => invalidate(["chat", "unread"], ["chat", "conversations"], ["chat", "users"], ["notifications"]))
          .catch(() => {});
        return;
      }

      toast.message(sender.name, {
        description: preview || "Sent you a message",
        action: { label: "Open", onClick: () => navigateRef.current(`/chat?c=${conversationId}`) },
      });
      if (document.hidden && typeof Notification !== "undefined" && Notification.permission === "granted") {
        const n = new Notification(sender.name, { body: preview || "Sent you a message", tag: `chat-${conversationId}` });
        n.onclick = () => {
          window.focus();
          navigateRef.current(`/chat?c=${conversationId}`);
          n.close();
        };
      }
    }

    const onRead = ({ conversationId }) => invalidate(["chat", "messages", conversationId], ["chat", "conversations"], ["chat", "unread"]);
    const onDeleted = ({ conversationId }) => invalidate(["chat", "messages", conversationId], ["chat", "conversations"]);

    function onTyping({ conversationId, userId, typing: isTyping }) {
      if (userId === myId) return;
      clearTimeout(typingTimers.current[conversationId]);
      setTyping((t) => ({ ...t, [conversationId]: !!isTyping }));
      // Safety net in case the "stopped typing" event is lost.
      if (isTyping) typingTimers.current[conversationId] = setTimeout(() => stopTyping(conversationId), 5000);
    }

    const onSnapshot = ({ onlineUserIds }) => setPresence((p) => ({ ...p, ready: true, online: new Set(onlineUserIds) }));
    const onPresence = ({ userId, online, lastSeenAt }) =>
      setPresence((p) => {
        const next = new Set(p.online);
        if (online) next.add(userId);
        else next.delete(userId);
        return { ...p, online: next, lastSeen: online ? p.lastSeen : { ...p.lastSeen, [userId]: lastSeenAt } };
      });
    // After a dropped connection we may have missed events: refetch everything.
    const onConnect = () => invalidate(["chat"]);

    socket.on("chat:message", onMessage);
    socket.on("chat:read", onRead);
    socket.on("chat:deleted", onDeleted);
    socket.on("chat:typing", onTyping);
    socket.on("presence:snapshot", onSnapshot);
    socket.on("presence:update", onPresence);
    socket.on("connect", onConnect);

    const timers = typingTimers.current;
    return () => {
      socket.off("chat:message", onMessage);
      socket.off("chat:read", onRead);
      socket.off("chat:deleted", onDeleted);
      socket.off("chat:typing", onTyping);
      socket.off("presence:snapshot", onSnapshot);
      socket.off("presence:update", onPresence);
      socket.off("connect", onConnect);
      Object.values(timers).forEach(clearTimeout);
      // This provider owns the connection: closing it here (logout / leaving the app shell)
      // also marks the user offline for everyone else.
      disconnectSocket();
    };
  }, [myId, queryClient]);

  const setActiveConversation = useCallback((id) => {
    activeConversationRef.current = id;
  }, []);

  const sendTyping = useCallback((conversationId, isTyping) => {
    connectSocket().emit("chat:typing", { conversationId, typing: isTyping });
  }, []);

  // Online status for a user row. Falls back to the REST value until the socket snapshot arrives.
  const getPresence = useCallback(
    (u) => ({
      online: presence.ready ? presence.online.has(u.id) : !!u.online,
      lastSeenAt: presence.lastSeen[u.id] || u.lastSeenAt || null,
    }),
    [presence]
  );

  const requestDesktopAlerts = useCallback(async () => {
    if (typeof Notification === "undefined") return;
    setAlertPermission(await Notification.requestPermission());
  }, []);

  const value = useMemo(
    () => ({ unreadTotal, typing, getPresence, sendTyping, setActiveConversation, alertPermission, requestDesktopAlerts }),
    [unreadTotal, typing, getPresence, sendTyping, setActiveConversation, alertPermission, requestDesktopAlerts]
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat must be used within a ChatProvider");
  return ctx;
}
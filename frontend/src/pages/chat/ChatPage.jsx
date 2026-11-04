import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MessagesSquare } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import ConversationList from "@/pages/chat/ConversationList";
import MessageThread from "@/pages/chat/MessageThread";
import EmptyState from "@/components/common/EmptyState";
import { chatApi } from "@/api/chat.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { useChat } from "@/context/ChatContext";
import { cn } from "@/lib/utils";

export default function ChatPage() {
  const [params, setParams] = useSearchParams();
  const conversationId = params.get("c");
  const [tab, setTab] = useState("recent");
  const [search, setSearch] = useState("");
  const { setActiveConversation } = useChat();

  // Lets the provider know which chat is on screen (no toast / badge for it).
  useEffect(() => {
    setActiveConversation(conversationId);
    return () => setActiveConversation(null);
  }, [conversationId, setActiveConversation]);

  const conversationsQuery = useQuery({ queryKey: ["chat", "conversations"], queryFn: chatApi.conversations });
  const usersQuery = useQuery({ queryKey: ["chat", "users"], queryFn: chatApi.users, enabled: tab === "all" });

  const startMutation = useMutation({
    mutationFn: (userId) => chatApi.start(userId),
    onSuccess: (conv) => setParams({ c: conv.id }),
    onError: (err) => toast.error(extractErrorMessage(err)),
  });

  const open = (id) => setParams({ c: id });

  return (
    <div className="flex h-[calc(100vh-7rem)] min-h-[480px] overflow-hidden rounded-xl border border-border bg-card shadow-card">
      <div className={cn("w-full shrink-0 border-r border-border md:w-80 lg:w-96", conversationId ? "hidden md:block" : "block")}>
        <ConversationList
          tab={tab}
          onTabChange={setTab}
          search={search}
          onSearch={setSearch}
          conversations={conversationsQuery.data}
          users={usersQuery.data}
          loading={tab === "recent" ? conversationsQuery.isLoading : usersQuery.isLoading}
          activeConversationId={conversationId}
          onSelectConversation={(c) => open(c.id)}
          onSelectUser={(u) => (u.conversationId ? open(u.conversationId) : startMutation.mutate(u.id))}
        />
      </div>

      <div className={cn("min-w-0 flex-1", conversationId ? "flex" : "hidden md:flex")}>
        {conversationId ? (
          <MessageThread key={conversationId} conversationId={conversationId} onBack={() => setParams({})} />
        ) : (
          <div className="flex flex-1 items-center justify-center p-6">
            <EmptyState icon={MessagesSquare} title="Select a conversation" description="Pick someone from Recent or All to start chatting. You can send text, images, PDFs and other files." className="border-0 bg-transparent" />
          </div>
        )}
      </div>
    </div>
  );
}
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { connectSocket, disconnectSocket } from "@/lib/socket";

// Subscribes to `notification:new` pushed by the backend (Socket.IO) and
// refreshes anything that may have changed as a result of the event.
export function useLiveNotifications() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const socket = connectSocket();

    function onNotification(notification) {
      toast.info(notification.title, { description: notification.message || undefined });
      ["notifications", "dashboard", "cases", "case", "plans", "plan", "reports", "report", "feedback"].forEach((key) =>
        queryClient.invalidateQueries({ queryKey: [key] })
      );
    }

    socket.on("notification:new", onNotification);
    return () => {
      socket.off("notification:new", onNotification);
      disconnectSocket();
    };
  }, [queryClient]);
}

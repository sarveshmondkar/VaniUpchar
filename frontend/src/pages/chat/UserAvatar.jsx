import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn, initials } from "@/lib/utils";

// Avatar with a presence dot: green = online, grey = offline.
export default function UserAvatar({ user, online, className }) {
  return (
    <span className="relative inline-flex shrink-0">
      <Avatar className={className}>
        {user.avatarUrl ? <AvatarImage src={user.avatarUrl} alt={user.name} /> : null}
        <AvatarFallback>{initials(user.name)}</AvatarFallback>
      </Avatar>
      <span
        title={online ? "Online" : "Offline"}
        className={cn("absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card", online ? "bg-emerald-500" : "bg-muted-foreground/40")}
      />
    </span>
  );
}
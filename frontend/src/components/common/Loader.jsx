import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Loader({ className, label = "Loading…" }) {
  return (
    <div className={cn("flex items-center justify-center gap-2 py-14 text-muted-foreground", className)}>
      <Loader2 className="h-5 w-5 animate-spin" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

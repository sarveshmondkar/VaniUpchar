import { cn, titleCase } from "@/lib/utils";

// Neutral label with a status dot. colorMap maps a value to the dot's bg class (see constants/modules.js).
export default function StatusBadge({ value, colorMap = {}, className }) {
  if (!value) return <span className="text-muted-foreground">—</span>;
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-foreground", className)}>
      <span className={cn("h-2 w-2 shrink-0 rounded-full", colorMap[value] || "bg-muted-foreground/50")} aria-hidden="true" />
      {titleCase(value)}
    </span>
  );
}

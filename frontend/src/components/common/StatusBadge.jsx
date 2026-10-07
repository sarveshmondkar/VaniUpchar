import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { titleCase } from "@/lib/utils";

export default function StatusBadge({ value, colorMap = {}, className }) {
  if (!value) return <span className="text-muted-foreground">—</span>;
  const classes = colorMap[value] || "bg-secondary text-secondary-foreground border-border";
  return <Badge variant="outline" className={cn("border font-medium", classes, className)}>{titleCase(value)}</Badge>;
}

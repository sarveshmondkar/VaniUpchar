import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export default function KpiCard({ icon: Icon, label, value, sub, tone = "primary", className, onClick }) {
  const tones = {
    primary: "bg-primary/10 text-primary",
    accent: "bg-accent/15 text-accent",
    success: "bg-success/10 text-success",
    warning: "bg-warning/15 text-warning",
  };
  return (
    <Card onClick={onClick} role={onClick ? "button" : undefined} className={cn("overflow-hidden transition-shadow", onClick && "cursor-pointer hover:shadow-md", className)}>
      <CardContent className="flex items-start justify-between p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
          <p className="mt-1.5 text-3xl font-extrabold tracking-tight text-foreground">{value}</p>
          {sub ? <p className="mt-1 text-xs text-muted-foreground">{sub}</p> : null}
        </div>
        {Icon ? (
          <div className={cn("flex h-11 w-11 items-center justify-center rounded-xl", tones[tone] || tones.primary)}>
            <Icon className="h-5 w-5" />
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

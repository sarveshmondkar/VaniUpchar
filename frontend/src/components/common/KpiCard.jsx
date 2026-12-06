import { cn } from "@/lib/utils";

// A stat: label, figure, optional context line. Clickable stats are real buttons (keyboard + focus ring).
// `icon` and `tone` are still accepted from existing callers but not drawn: the number is the content.
export default function KpiCard({ label, value, sub, className, onClick }) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "flex w-full flex-col items-start rounded-xl border border-border bg-card p-4 text-left sm:p-5 shadow-card",
        onClick && "transition-colors hover:border-muted-foreground/30 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="mt-2 text-2xl font-semibold sm:text-[28px] leading-none tabular-nums text-foreground">{value ?? 0}</span>
      {sub ? <span className="mt-2 text-xs text-muted-foreground">{sub}</span> : null}
    </Comp>
  );
}

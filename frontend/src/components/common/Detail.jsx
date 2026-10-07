import { cn } from "@/lib/utils";

// Label + value pair used in detail views.
export function Detail({ label, children, className }) {
  return (
    <div className={className}>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm text-foreground">{children || <span className="text-muted-foreground">—</span>}</div>
    </div>
  );
}

export function DetailGrid({ children, className }) {
  return <div className={cn("grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3", className)}>{children}</div>;
}

// Multi-line free text (notes, observations…) that keeps line breaks.
export function RichText({ children }) {
  if (!children) return <span className="text-muted-foreground">—</span>;
  return <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{children}</p>;
}

import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

// Dependency-free checkbox styled like the other shadcn primitives.
const Checkbox = React.forwardRef(({ className, checked, onCheckedChange, disabled, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    role="checkbox"
    aria-checked={!!checked}
    disabled={disabled}
    onClick={() => onCheckedChange?.(!checked)}
    className={cn(
      "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50",
      checked ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card hover:border-muted-foreground/50",
      className
    )}
    {...props}
  >
    {checked ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
  </button>
));
Checkbox.displayName = "Checkbox";

export { Checkbox };
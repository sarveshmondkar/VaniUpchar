import { cn } from "@/lib/utils";

// 1–5 pill selector used by the clinical rating form.
export default function ScoreInput({ value, onChange }) {
  return (
    <div role="radiogroup" className="flex gap-1.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} of 5`}
          onClick={() => onChange(n)}
          className={cn(
            "h-9 w-9 rounded-md border text-sm font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value === n ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
          )}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

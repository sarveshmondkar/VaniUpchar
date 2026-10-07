import { cn } from "@/lib/utils";

// 1–5 pill selector used by the clinical rating form.
export default function ScoreInput({ value, onChange }) {
  return (
    <div className="flex gap-1.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          className={cn(
            "h-9 w-9 rounded-lg border text-sm font-semibold transition-colors",
            value === n ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background text-muted-foreground hover:bg-secondary"
          )}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

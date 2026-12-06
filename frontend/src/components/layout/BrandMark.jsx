import { cn } from "@/lib/utils";

// The VaniUpchar mark: five bars of a spoken syllable, drawn flat in one colour.
const BARS = [5, 10, 14, 8, 4];

export function WaveGlyph({ className }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      {BARS.map((h, i) => (
        <rect key={i} x={2 + i * 3.4} y={10 - h / 2} width="2.2" height={h} rx="1.1" fill="currentColor" />
      ))}
    </svg>
  );
}

// Logo lockup. `inverted` is for the dark teal auth panel.
export default function BrandMark({ inverted = false, subtitle = true, className }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", inverted ? "bg-white/10 text-white" : "bg-primary text-primary-foreground")}>
        <WaveGlyph className="h-5 w-5" />
      </span>
      <span className="leading-none">
        <span className={cn("block text-[15px] font-semibold", inverted ? "text-white" : "text-foreground")}>VaniUpchar</span>
        {subtitle ? <span className={cn("mt-1 block text-[11px]", inverted ? "text-white/60" : "text-muted-foreground")}>वाणी उपचार · Speech therapy</span> : null}
      </span>
    </span>
  );
}

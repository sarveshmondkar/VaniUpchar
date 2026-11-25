import { cn } from "@/lib/utils";

// Small dashboard charts in plain SVG (like GoalProgressChart): no chart library.
// Every chart has a text summary for screen readers; the visible legend repeats the numbers.

const shortDate = (d, opts) => new Date(d).toLocaleDateString("en-IN", opts);

// Ring split into segments. segments: [{ label, value, stroke: "stroke-…", dot: "bg-…" }]
export function Donut({ segments, centerValue, centerLabel, onSelect }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  const R = 42;
  const C = 2 * Math.PI * R;
  let offset = 0;
  const summary = total ? segments.filter((s) => s.value).map((s) => `${s.label} ${s.value}`).join(", ") : "No data yet";
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <svg viewBox="0 0 100 100" className="h-36 w-36 shrink-0" role="img" aria-label={summary}>
        <circle cx="50" cy="50" r={R} fill="none" className="stroke-secondary" strokeWidth="12" />
        {total
          ? segments.map((s) => {
              const len = (s.value / total) * C;
              const el = s.value ? (
                <circle key={s.label} cx="50" cy="50" r={R} fill="none" className={cn(s.stroke, "transition-all")} strokeWidth="12" strokeDasharray={`${Math.max(len - 1.5, 0.5)} ${C}`} strokeDashoffset={-offset} transform="rotate(-90 50 50)" />
              ) : null;
              offset += len;
              return el;
            })
          : null}
        <text x="50" y="52" textAnchor="middle" className="fill-foreground text-[20px] font-extrabold">{centerValue ?? total}</text>
        <text x="50" y="64" textAnchor="middle" className="fill-muted-foreground text-[8px] uppercase tracking-wider">{centerLabel}</text>
      </svg>
      <ul className="w-full space-y-1.5 text-sm">
        {segments.map((s) => (
          <li key={s.label}>
            <button type="button" disabled={!onSelect} onClick={() => onSelect?.(s.key)} className="flex w-full items-center gap-2 rounded-md px-1.5 py-0.5 text-left hover:bg-secondary disabled:hover:bg-transparent">
              <span className={cn("h-2.5 w-2.5 rounded-full", s.dot)} aria-hidden="true" />
              <span className="flex-1">{s.label}</span>
              <span className="font-semibold tabular-nums">{s.value}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const OUTCOMES = [
  { key: "COMPLETED", label: "Completed", fill: "fill-primary", dot: "bg-primary" },
  { key: "MISSED", label: "Missed", fill: "fill-accent", dot: "bg-accent" },
  { key: "CANCELLED", label: "Cancelled", fill: "fill-muted-foreground/40", dot: "bg-muted-foreground/40" },
];

// Stacked weekly columns of session outcomes, plus the attendance rate.
export function WeeklySessions({ weeks }) {
  const W = 560;
  const H = 170;
  const pad = { top: 10, bottom: 24, left: 26 };
  const max = Math.max(4, ...weeks.map((w) => w.COMPLETED + w.MISSED + w.CANCELLED));
  const step = Math.ceil(max / 4);
  const top = step * 4;
  const plotH = H - pad.top - pad.bottom;
  const colW = (W - pad.left) / weeks.length;
  const y = (v) => pad.top + plotH - (v / top) * plotH;

  const done = weeks.reduce((s, w) => s + w.COMPLETED, 0);
  const missed = weeks.reduce((s, w) => s + w.MISSED, 0);
  const attendance = done + missed ? Math.round((done / (done + missed)) * 100) : null;
  const summary = `${done} completed and ${missed} missed sessions in the last ${weeks.length} weeks` + (attendance != null ? `, attendance ${attendance}%` : "");

  return (
    <figure>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div className="flex gap-6">
          <Stat value={done} label="completed" />
          <Stat value={attendance != null ? `${attendance}%` : "—"} label="attendance" />
        </div>
        <Legend items={OUTCOMES} />
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={summary}>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <line x1={pad.left} x2={W} y1={y(i * step)} y2={y(i * step)} className="stroke-border" strokeDasharray={i ? "3 4" : undefined} />
            <text x={pad.left - 6} y={y(i * step) + 3} textAnchor="end" className="fill-muted-foreground text-[10px]">{i * step}</text>
          </g>
        ))}
        {weeks.map((w, i) => {
          let base = 0;
          const x = pad.left + i * colW + colW * 0.22;
          const bw = colW * 0.56;
          const isNow = i === weeks.length - 1;
          return (
            <g key={w.weekStart}>
              <title>{`Week of ${shortDate(w.weekStart, { day: "numeric", month: "short" })}: ${w.COMPLETED} completed, ${w.MISSED} missed, ${w.CANCELLED} cancelled`}</title>
              {OUTCOMES.map((o) => {
                const v = w[o.key];
                if (!v) return null;
                const rect = <rect key={o.key} x={x} width={bw} y={y(base + v)} height={y(base) - y(base + v)} rx="3" className={o.fill} />;
                base += v;
                return rect;
              })}
              <text x={x + bw / 2} y={H - 8} textAnchor="middle" className={cn("text-[10px]", isNow ? "fill-primary font-semibold" : "fill-muted-foreground")}>
                {isNow ? "This wk" : shortDate(w.weekStart, { day: "numeric", month: "short" })}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

// Horizontal bars, e.g. caseload per person or rating per criterion. rows: [{ id, label, sub, value }]
export function BarList({ rows, max, format = (v) => v, barClass = "bg-primary", empty = "Nothing to show yet." }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  const top = max ?? Math.max(1, ...rows.map((r) => r.value ?? 0));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.id ?? r.label}>
          <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
            <span className="truncate font-medium">
              {r.label}
              {r.sub ? <span className="ml-1.5 text-xs font-normal text-muted-foreground">{r.sub}</span> : null}
            </span>
            <span className="font-semibold tabular-nums">{r.value == null ? "—" : format(r.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
            <div className={cn("h-full rounded-full transition-all duration-500", barClass)} style={{ width: `${((r.value ?? 0) / top) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

// Simple columns with values on top, e.g. new cases per month.
export function Columns({ items, label }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  const total = items.reduce((s, i) => s + i.value, 0);
  return (
    <figure>
      <div className="flex h-36 items-end gap-2" role="img" aria-label={`${label}: ${items.map((i) => `${i.label} ${i.value}`).join(", ")}`}>
        {items.map((i, idx) => (
          <div key={i.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-xs font-semibold tabular-nums">{i.value || ""}</span>
            <div
              className={cn("w-full max-w-10 rounded-t-md transition-all duration-500", idx === items.length - 1 ? "bg-accent" : "bg-primary/70")}
              style={{ height: `${Math.max((i.value / max) * 100, i.value ? 6 : 2)}%` }}
            />
            <span className="text-[11px] text-muted-foreground">{i.label}</span>
          </div>
        ))}
      </div>
      <figcaption className="mt-2 text-xs text-muted-foreground">{total} in the last {items.length} months</figcaption>
    </figure>
  );
}

// Score out of 5 as a ring.
export function ScoreRing({ score, label }) {
  const R = 40;
  const C = 2 * Math.PI * R;
  const pct = score ? Math.min(score / 5, 1) : 0;
  return (
    <svg viewBox="0 0 100 100" className="h-32 w-32 shrink-0" role="img" aria-label={score ? `${label} ${score.toFixed(2)} out of 5` : `No ${label.toLowerCase()} yet`}>
      <circle cx="50" cy="50" r={R} fill="none" className="stroke-secondary" strokeWidth="10" />
      <circle cx="50" cy="50" r={R} fill="none" className="stroke-success transition-all duration-700" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${pct * C} ${C}`} transform="rotate(-90 50 50)" />
      <text x="50" y="52" textAnchor="middle" className="fill-foreground text-[22px] font-extrabold">{score ? score.toFixed(1) : "—"}</text>
      <text x="50" y="66" textAnchor="middle" className="fill-muted-foreground text-[9px]">out of 5</text>
    </svg>
  );
}

function Stat({ value, label }) {
  return (
    <div>
      <p className="text-2xl font-extrabold leading-none tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function Legend({ items }) {
  return (
    <ul className="flex flex-wrap gap-3 text-xs text-muted-foreground">
      {items.map((i) => (
        <li key={i.key} className="flex items-center gap-1.5">
          <span className={cn("h-2.5 w-2.5 rounded-sm", i.dot)} aria-hidden="true" />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

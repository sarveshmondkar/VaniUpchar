import { Check, Repeat } from "lucide-react";
import { cn } from "@/lib/utils";

const HOUR_PX = 48;
const SNAP = 15; // minutes
const minutesOf = (d) => d.getHours() * 60 + d.getMinutes();
const fmtTime = (d) => new Date(d).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
const STATUS_CLASS = {
  SCHEDULED: "border-info bg-info/10 text-foreground",
  COMPLETED: "border-success bg-success/10 text-foreground",
  MISSED: "border-destructive bg-destructive/10 text-foreground",
  CANCELLED: "border-muted-foreground/40 bg-muted text-muted-foreground line-through",
};

// Side-by-side lanes for visits that overlap in time (e.g. several therapists on one day).
function withLanes(items) {
  const laneEnds = [];
  const placed = items.map((a) => {
    const start = minutesOf(new Date(a.scheduledAt));
    let lane = laneEnds.findIndex((end) => end <= start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = start + a.durationMinutes;
    return { a, start, lane };
  });
  return placed.map((p) => ({ ...p, lanes: laneEnds.length }));
}

// Week calendar: one column per day, one row per hour. Working hours are shaded; clicking free time books it.
// shortcut: positions use the browser's time zone and working hours are clinic time; they match while staff use the app in India.
export default function WeekGrid({ days, appointments, hours = [], canBook, onSlotClick, onOpen }) {
  const byDay = days.map((day) => appointments.filter((a) => new Date(a.scheduledAt).toDateString() === day.toDateString()));
  const earliest = Math.min(7 * 60, ...appointments.map((a) => minutesOf(new Date(a.scheduledAt))), ...hours.map((h) => h.startMinute));
  const latest = Math.max(20 * 60, ...appointments.map((a) => minutesOf(new Date(a.scheduledAt)) + a.durationMinutes), ...hours.map((h) => h.endMinute));
  const startHour = Math.floor(earliest / 60);
  const endHour = Math.min(24, Math.ceil(latest / 60));
  const top = (minute) => ((minute - startHour * 60) / 60) * HOUR_PX;
  const height = (endHour - startHour) * HOUR_PX;
  const now = new Date();

  function handleColumnClick(e, day) {
    if (!canBook || e.target !== e.currentTarget) return;
    const minute = startHour * 60 + Math.floor(((e.nativeEvent.offsetY / HOUR_PX) * 60) / SNAP) * SNAP;
    const at = new Date(day);
    at.setHours(0, minute, 0, 0);
    if (at > now) onSlotClick(at);
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-card scrollbar-thin">
      <div className="min-w-[760px]">
        <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-border text-xs">
          <div />
          {days.map((d) => (
            <div key={d.toISOString()} className={cn("border-l border-border px-2 py-2 text-center", d.toDateString() === now.toDateString() ? "font-medium text-primary" : "text-muted-foreground")}>
              {d.toLocaleDateString("en-IN", { weekday: "short" })}{" "}
              <span className={cn("tabular-nums", d.toDateString() === now.toDateString() ? "text-primary" : "text-foreground")}>{d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-[56px_repeat(7,1fr)]">
          <div className="relative" style={{ height }}>
            {Array.from({ length: endHour - startHour }, (_, i) => (
              <span key={i} className="absolute right-2 -translate-y-1/2 font-mono text-[10px] text-muted-foreground" style={{ top: i * HOUR_PX }}>
                {i === 0 ? "" : `${(startHour + i) % 12 || 12} ${startHour + i < 12 ? "am" : "pm"}`}
              </span>
            ))}
          </div>

          {days.map((day, di) => (
            <div
              key={day.toISOString()}
              className={cn("relative border-l border-border", canBook && "cursor-copy")}
              style={{
                height,
                backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${HOUR_PX - 1}px, hsl(var(--border)) ${HOUR_PX - 1}px, hsl(var(--border)) ${HOUR_PX}px)`,
              }}
              onClick={(e) => handleColumnClick(e, day)}
            >
              {hours
                .filter((h) => h.weekday === day.getDay())
                .map((h) => (
                  <div key={h.id ?? `${h.weekday}-${h.startMinute}`} className="pointer-events-none absolute inset-x-0 bg-primary/[0.05]" style={{ top: top(h.startMinute), height: top(h.endMinute) - top(h.startMinute) }} />
                ))}

              {withLanes(byDay[di]).map(({ a, start, lane, lanes }) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onOpen(a)}
                  aria-label={`${fmtTime(a.scheduledAt)}, ${a.case.patient.name}, ${a.arrivedAt && a.status === "SCHEDULED" ? "arrived" : a.status.toLowerCase()}`}
                  className={cn("absolute overflow-hidden rounded border-l-[3px] px-1.5 py-0.5 text-left text-[11px] leading-tight transition-shadow hover:z-10 hover:shadow-pop focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", STATUS_CLASS[a.status])}
                  style={{
                    top: top(start) + 1,
                    height: Math.max(18, (a.durationMinutes / 60) * HOUR_PX - 2),
                    left: `calc(${(lane / lanes) * 100}% + 2px)`,
                    width: `calc(${100 / lanes}% - 4px)`,
                  }}
                >
                  <span className="font-medium tabular-nums">{fmtTime(a.scheduledAt)}</span> {a.case.patient.name}
                  {a.seriesId ? <Repeat className="ml-1 inline h-3 w-3 opacity-70" aria-label="Weekly series" /> : null}
                  {a.arrivedAt && a.status === "SCHEDULED" ? <Check className="ml-1 inline h-3 w-3 text-success" aria-label="Arrived" /> : null}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

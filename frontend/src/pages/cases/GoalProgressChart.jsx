import { formatDate } from "@/lib/utils";

const W = 560;
const H = 200;
const PAD = { top: 12, right: 16, bottom: 28, left: 36 };
const x0 = PAD.left;
const x1 = W - PAD.right;
const yOf = (pct) => PAD.top + ((100 - pct) / 100) * (H - PAD.top - PAD.bottom);

// Accuracy per session for one goal, with dashed baseline and target lines. Plain SVG, no chart library.
export default function GoalProgressChart({ goal }) {
  const { points, baselinePercent, targetPercent } = goal;
  const xOf = (i) => (points.length === 1 ? (x0 + x1) / 2 : x0 + (i / (points.length - 1)) * (x1 - x0));
  const latest = points.at(-1);
  const summary = latest
    ? `Latest accuracy ${latest.accuracy}% in session ${latest.sessionNumber}` +
      (baselinePercent != null ? `, baseline ${baselinePercent}%` : "") +
      (targetPercent != null ? `, target ${targetPercent}%` : "") +
      ` (${points.length} session${points.length === 1 ? "" : "s"} measured)`
    : "No session data recorded for this goal yet";
  const metTarget = latest && targetPercent != null && latest.accuracy >= targetPercent;

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={summary}>
        {[0, 25, 50, 75, 100].map((pct) => (
          <g key={pct}>
            <line x1={x0} x2={x1} y1={yOf(pct)} y2={yOf(pct)} className="stroke-border" strokeWidth="1" />
            <text x={x0 - 6} y={yOf(pct) + 4} textAnchor="end" className="fill-muted-foreground text-[10px]">{pct}%</text>
          </g>
        ))}

        {baselinePercent != null && (
          <g>
            <line x1={x0} x2={x1} y1={yOf(baselinePercent)} y2={yOf(baselinePercent)} className="stroke-muted-foreground" strokeWidth="1.5" strokeDasharray="4 4" />
            <text x={x1} y={yOf(baselinePercent) - 4} textAnchor="end" className="fill-muted-foreground text-[10px]">Baseline {baselinePercent}%</text>
          </g>
        )}
        {targetPercent != null && (
          <g>
            <line x1={x0} x2={x1} y1={yOf(targetPercent)} y2={yOf(targetPercent)} className="stroke-emerald-600" strokeWidth="1.5" strokeDasharray="6 3" />
            <text x={x1} y={yOf(targetPercent) - 4} textAnchor="end" className="fill-emerald-700 text-[10px] dark:fill-emerald-400">Target {targetPercent}%</text>
          </g>
        )}

        {points.length > 1 && (
          <polyline points={points.map((p, i) => `${xOf(i)},${yOf(p.accuracy)}`).join(" ")} fill="none" className="stroke-primary" strokeWidth="2" />
        )}
        {points.map((p, i) => (
          <g key={p.sessionNumber}>
            <circle cx={xOf(i)} cy={yOf(p.accuracy)} r="4" className="fill-primary">
              <title>{`Session ${p.sessionNumber} (${formatDate(p.sessionDate)}): ${p.correct}/${p.trials} = ${p.accuracy}%`}</title>
            </circle>
            <text x={xOf(i)} y={H - 10} textAnchor="middle" className="fill-muted-foreground text-[10px]">#{p.sessionNumber}</text>
          </g>
        ))}
      </svg>
      <figcaption className="mt-1 text-xs text-muted-foreground">
        {summary}
        {metTarget ? <span className="font-medium text-emerald-700 dark:text-emerald-400"> · target reached</span> : null}
      </figcaption>
    </figure>
  );
}

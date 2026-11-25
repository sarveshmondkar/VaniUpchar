import prisma from "../config/prisma.js";
import { PLAN_STATUS } from "../constants/statuses.js";

const pct = (correct, trials) => Math.round((correct / trials) * 100);

// Per-goal results across sessions fromSession..toSession of a case: goals of the current approved plan,
// plus any older-plan goal that has data in the range. Accuracy is correct/trials; the average is pooled.
export async function computeGoalOutcomes(caseId, fromSession, toSession, db = prisma) {
  const [plan, measures] = await Promise.all([
    db.therapyPlan.findFirst({
      where: { caseId, status: PLAN_STATUS.APPROVED },
      orderBy: { version: "desc" },
      select: { goals: { orderBy: { order: "asc" } } },
    }),
    db.sessionGoalMeasure.findMany({
      where: { session: { caseId, deletedAt: null, sessionNumber: { gte: fromSession, lte: toSession } } },
      include: { goal: true, session: { select: { sessionNumber: true } } },
      orderBy: { session: { sessionNumber: "asc" } },
    }),
  ]);

  const goals = new Map((plan?.goals || []).map((g) => [g.id, g]));
  for (const m of measures) if (!goals.has(m.goalId)) goals.set(m.goalId, m.goal);

  return [...goals.values()].map((g) => {
    const ms = measures.filter((m) => m.goalId === g.id);
    const trials = ms.reduce((n, m) => n + m.trials, 0);
    const correct = ms.reduce((n, m) => n + m.correct, 0);
    const latest = ms.length ? pct(ms.at(-1).correct, ms.at(-1).trials) : null;
    return {
      goalId: g.id,
      description: g.description,
      baselinePercent: g.baselinePercent,
      targetPercent: g.targetPercent,
      measurementMethod: g.measurementMethod,
      cueLevel: g.cueLevel,
      sessionsMeasured: ms.length,
      firstAccuracy: ms.length ? pct(ms[0].correct, ms[0].trials) : null,
      latestAccuracy: latest,
      averageAccuracy: trials ? pct(correct, trials) : null,
      targetMet: latest !== null && g.targetPercent != null ? latest >= g.targetPercent : null,
    };
  });
}

// Session outcomes in the range, e.g. { COMPLETED: 10, MISSED: 1, CANCELLED: 0 }.
export async function computeAttendance(caseId, fromSession, toSession, db = prisma) {
  const rows = await db.therapySession.groupBy({
    by: ["status"],
    where: { caseId, deletedAt: null, sessionNumber: { gte: fromSession, lte: toSession } },
    _count: { _all: true },
  });
  return Object.fromEntries(["COMPLETED", "MISSED", "CANCELLED"].map((s) => [s, rows.find((r) => r.status === s)?._count._all ?? 0]));
}

// Plain-text draft of "progress against goals" for the clinician to edit.
export function formatGoalOutcomes(outcomes) {
  if (!outcomes.length) return "";
  return outcomes
    .map((o, i) => {
      const range = [o.baselinePercent != null && `baseline ${o.baselinePercent}%`, o.targetPercent != null && `target ${o.targetPercent}%`].filter(Boolean).join(", ");
      const head = `${i + 1}. ${o.description}${range ? ` (${range})` : ""}`;
      if (!o.sessionsMeasured) return `${head}\n   No goal data recorded in these sessions.`;
      const trend = o.sessionsMeasured > 1 ? `${o.firstAccuracy}% → ${o.latestAccuracy}%` : `${o.latestAccuracy}%`;
      const met = o.targetMet === null ? "" : o.targetMet ? " Target met." : " Target not yet met.";
      return `${head}\n   Accuracy ${trend} across ${o.sessionsMeasured} measured session${o.sessionsMeasured === 1 ? "" : "s"} (average ${o.averageAccuracy}%).${met}`;
    })
    .join("\n");
}

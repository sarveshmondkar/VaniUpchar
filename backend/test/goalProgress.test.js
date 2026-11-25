import { randomUUID } from "node:crypto";
import { describe, it, expect, beforeAll } from "vitest";
import { createInstitute, expectOk } from "./helpers.js";

describe("measurable goals and per-session goal data", () => {
  let t, caseId, goalIds, sessionId;

  beforeAll(async () => {
    t = await createInstitute("progress");
    const patient = await expectOk(await t.coordinator.agent.post("/api/patients").send({ name: "Progress Patient" }), "patient");
    caseId = (await expectOk(await t.coordinator.agent.post("/api/cases").send({ patientId: patient.id, chiefComplaint: "Articulation" }), "case")).id;
    await expectOk(
      await t.coordinator.agent.post(`/api/cases/${caseId}/allocate`).send({ therapistId: t.therapist.id, supervisorId: t.supervisor.id }),
      "allocate",
    );
  });

  it("rejects a baseline or target outside 0–100%", async () => {
    const res = await t.therapist.agent.post("/api/plans").send({
      caseId,
      goals: [{ description: "Bad goal", baselinePercent: 120, activities: [{ title: "Drill" }] }],
    });
    expect(res.status).toBe(400);
  });

  it("stores baseline, target, method and cue level on goals", async () => {
    const plan = await expectOk(
      await t.therapist.agent.post("/api/plans").send({
        caseId,
        goals: [
          { description: "/s/ in words", baselinePercent: 30, targetPercent: 80, measurementMethod: "% correct in 10 trials", cueLevel: "MINIMAL", activities: [{ title: "Minimal pairs" }] },
          { description: "/r/ in syllables", activities: [{ title: "Syllable drill" }] },
        ],
      }),
      "plan",
    );
    expect(plan.goals[0]).toMatchObject({ baselinePercent: 30, targetPercent: 80, measurementMethod: "% correct in 10 trials", cueLevel: "MINIMAL" });
    expect(plan.goals[1].baselinePercent).toBeNull();
    goalIds = plan.goals.map((g) => g.id);

    await expectOk(await t.therapist.agent.post(`/api/plans/${plan.id}/submit`), "submit");
    await expectOk(await t.supervisor.agent.post(`/api/plans/${plan.id}/review`).send({ decision: "APPROVED" }), "approve");
  });

  it("validates session measures", async () => {
    const base = { caseId, sessionDate: "2026-04-01", activitiesDone: "Drills" };
    const bad = [
      [{ goalId: goalIds[0], trials: 10, correct: 11 }], // more correct than trials
      [{ goalId: goalIds[0], trials: 0, correct: 0 }], // no trials
      [{ goalId: randomUUID(), trials: 10, correct: 5 }], // goal not in this plan
      [{ goalId: goalIds[0], trials: 10, correct: 5 }, { goalId: goalIds[0], trials: 10, correct: 6 }], // same goal twice
    ];
    for (const measures of bad) {
      const res = await t.therapist.agent.post("/api/sessions").send({ ...base, measures });
      expect(res.status, JSON.stringify(measures)).toBe(400);
    }
  });

  it("records measures and returns accuracy per goal over sessions", async () => {
    const first = await expectOk(
      await t.therapist.agent.post("/api/sessions").send({
        caseId,
        sessionDate: "2026-04-02",
        activitiesDone: "Drills",
        measures: [{ goalId: goalIds[0], trials: 10, correct: 4, cueLevel: "MODERATE" }],
      }),
      "session 1",
    );
    sessionId = first.id;
    expect(first.measures).toHaveLength(1);

    await expectOk(
      await t.therapist.agent.post("/api/sessions").send({
        caseId,
        sessionDate: "2026-04-03",
        activitiesDone: "Drills",
        measures: [
          { goalId: goalIds[0], trials: 10, correct: 7, cueLevel: "MINIMAL" },
          { goalId: goalIds[1], trials: 20, correct: 5 },
        ],
      }),
      "session 2",
    );

    const progress = await expectOk(await t.supervisor.agent.get(`/api/cases/${caseId}/progress`), "progress");
    expect(progress).toHaveLength(2);
    expect(progress[0]).toMatchObject({ id: goalIds[0], baselinePercent: 30, targetPercent: 80, isCurrentPlan: true });
    expect(progress[0].points.map((p) => p.accuracy)).toEqual([40, 70]);
    expect(progress[1].points.map((p) => p.accuracy)).toEqual([25]);
  });

  it("editing a session's measures replaces them", async () => {
    await expectOk(
      await t.therapist.agent.patch(`/api/sessions/${sessionId}`).send({ measures: [{ goalId: goalIds[0], trials: 10, correct: 5 }] }),
      "edit measures",
    );
    const progress = await expectOk(await t.therapist.agent.get(`/api/cases/${caseId}/progress`), "progress");
    expect(progress[0].points.map((p) => p.accuracy)).toEqual([50, 70]);
  });
});

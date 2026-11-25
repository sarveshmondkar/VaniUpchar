import { describe, it, expect, beforeAll } from "vitest";
import prisma from "../src/config/prisma.js";
import { createInstitute, expectOk } from "./helpers.js";

describe("progress reports built from goal data", () => {
  let t, caseId, goalId, reportId;

  beforeAll(async () => {
    t = await createInstitute("report");
    const patient = await expectOk(await t.coordinator.agent.post("/api/patients").send({ name: "Report Patient" }), "patient");
    caseId = (await expectOk(await t.coordinator.agent.post("/api/cases").send({ patientId: patient.id, chiefComplaint: "Articulation" }), "case")).id;
    await expectOk(
      await t.coordinator.agent.post(`/api/cases/${caseId}/allocate`).send({ therapistId: t.therapist.id, supervisorId: t.supervisor.id }),
      "allocate",
    );
    const plan = await expectOk(
      await t.therapist.agent.post("/api/plans").send({
        caseId,
        goals: [
          { description: "/s/ in words", baselinePercent: 30, targetPercent: 80, activities: [{ title: "Minimal pairs" }] },
          { description: "/r/ in syllables", activities: [{ title: "Syllable drill" }] },
        ],
      }),
      "plan",
    );
    goalId = plan.goals[0].id;
    await expectOk(await t.therapist.agent.post(`/api/plans/${plan.id}/submit`), "submit plan");
    await expectOk(await t.supervisor.agent.post(`/api/plans/${plan.id}/review`).send({ decision: "APPROVED" }), "approve plan");

    await expectOk(
      await t.therapist.agent.post("/api/sessions").send({ caseId, sessionDate: "2026-05-01", status: "MISSED", activitiesDone: "Absent" }),
      "missed session",
    );
    // 10 completed sessions; goal 1 measured in the first 4 only: 4/10, 5/10, 7/10, 9/10.
    const correct = [4, 5, 7, 9];
    for (let i = 0; i < 10; i++) {
      await expectOk(
        await t.therapist.agent.post("/api/sessions").send({
          caseId,
          sessionDate: `2026-05-${String(i + 2).padStart(2, "0")}`,
          activitiesDone: "Drills",
          ...(i < correct.length ? { measures: [{ goalId, trials: 10, correct: correct[i] }] } : {}),
        }),
        `session ${i + 1}`,
      );
    }
  });

  it("drafts 'progress against goals' from the goal data when left blank", async () => {
    const report = await expectOk(await t.therapist.agent.post("/api/reports").send({ caseId, summary: "Ten sessions completed." }), "create report");
    reportId = report.id;
    expect(report.goalsProgress).toContain("/s/ in words (baseline 30%, target 80%)");
    expect(report.goalsProgress).toContain("Accuracy 40% → 90% across 4 measured sessions (average 63%). Target met.");
    expect(report.goalsProgress).toContain("/r/ in syllables\n   No goal data recorded in these sessions.");
  });

  it("returns live outcomes and attendance while the report is a draft", async () => {
    const report = await expectOk(await t.supervisor.agent.get(`/api/reports/${reportId}`), "get report");
    expect(report.snapshot).toBeNull();
    expect(report.attendance).toEqual({ COMPLETED: 10, MISSED: 1, CANCELLED: 0 });
    expect(report.goalOutcomes[0]).toMatchObject({ goalId, sessionsMeasured: 4, firstAccuracy: 40, latestAccuracy: 90, averageAccuracy: 63, targetMet: true });
    expect(report.goalOutcomes[1]).toMatchObject({ sessionsMeasured: 0, latestAccuracy: null, targetMet: null });
  });

  it("freezes what was submitted, even if underlying data changes later", async () => {
    await expectOk(await t.therapist.agent.post(`/api/reports/${reportId}/submit`), "submit");

    const submitted = await expectOk(await t.supervisor.agent.get(`/api/reports/${reportId}`), "get submitted");
    expect(submitted.snapshot).toMatchObject({
      reportNumber: 1,
      patient: { name: "Report Patient" },
      therapistName: "Test THERAPIST",
      supervisorName: "Test SUPERVISOR",
      summary: "Ten sessions completed.",
    });

    // Change the recorded data behind the API's back: the submitted report must not move.
    await prisma.sessionGoalMeasure.updateMany({ where: { goalId }, data: { correct: 1 } });
    const after = await expectOk(await t.supervisor.agent.get(`/api/reports/${reportId}`), "get after change");
    expect(after.goalOutcomes[0]).toMatchObject({ latestAccuracy: 90, averageAccuracy: 63 });

    await expectOk(await t.supervisor.agent.post(`/api/reports/${reportId}/review`).send({ decision: "APPROVED" }), "approve");
    const approved = await expectOk(await t.therapist.agent.get(`/api/reports/${reportId}`), "get approved");
    expect(approved.goalOutcomes[0].latestAccuracy).toBe(90);
  });
});

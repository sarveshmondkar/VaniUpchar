import { describe, it, expect, beforeAll } from "vitest";
import { createInstitute, expectOk } from "./helpers.js";

describe("institute rules: report threshold and rating weights", () => {
  let t, caseId;

  beforeAll(async () => {
    t = await createInstitute("rules");
    const patient = await expectOk(await t.coordinator.agent.post("/api/patients").send({ name: "Rules Patient" }), "patient");
    caseId = (await expectOk(await t.coordinator.agent.post("/api/cases").send({ patientId: patient.id, chiefComplaint: "Fluency" }), "case")).id;
    await expectOk(
      await t.coordinator.agent.post(`/api/cases/${caseId}/allocate`).send({ therapistId: t.therapist.id, supervisorId: t.supervisor.id }),
      "allocate",
    );
    const plan = await expectOk(
      await t.therapist.agent.post("/api/plans").send({ caseId, goals: [{ description: "Easy onset", activities: [{ title: "Breathing" }] }] }),
      "plan",
    );
    await expectOk(await t.therapist.agent.post(`/api/plans/${plan.id}/submit`), "submit plan");
    await expectOk(await t.supervisor.agent.post(`/api/plans/${plan.id}/review`).send({ decision: "APPROVED" }), "approve plan");
  });

  it("defaults to 10 sessions and equal weights; only the admin can change them", async () => {
    const rules = await expectOk(await t.therapist.agent.get("/api/institute/rules"), "read rules");
    expect(rules.reportSessionThreshold).toBe(10);
    expect(Object.values(rules.ratingWeights)).toEqual([1, 1, 1, 1, 1]);

    expect((await t.coordinator.agent.put("/api/institute/rules").send({ reportSessionThreshold: 3 })).status).toBe(403);
    expect((await t.admin.put("/api/institute/rules").send({ reportSessionThreshold: 0 })).status).toBe(400);
    expect((await t.admin.put("/api/institute/rules").send({ ratingWeights: { planningScore: 2 } })).status).toBe(400); // all five needed

    const saved = await expectOk(await t.admin.put("/api/institute/rules").send({ reportSessionThreshold: 3 }), "set threshold");
    expect(saved.reportSessionThreshold).toBe(3);
  });

  it("a report becomes due after the institute's threshold", async () => {
    for (let i = 1; i <= 3; i++) {
      expect((await t.therapist.agent.post("/api/reports").send({ caseId, summary: "Too early" })).status).toBe(400);
      await expectOk(
        await t.therapist.agent.post("/api/sessions").send({ caseId, sessionDate: `2026-06-0${i}`, activitiesDone: "Drills" }),
        `session ${i}`,
      );
    }
    const caseRecord = await expectOk(await t.therapist.agent.get(`/api/cases/${caseId}`), "case");
    expect(caseRecord.reportDue).toBe(true);
    const due = await expectOk(await t.therapist.agent.get("/api/cases?reportDue=true"), "due list");
    expect(due.map((c) => c.id)).toContain(caseId);
    await expectOk(await t.therapist.agent.post("/api/reports").send({ caseId, summary: "Three sessions." }), "report");
  });

  it("weights the overall rating", async () => {
    const ratingWeights = { planningScore: 3, sessionHandlingScore: 1, documentationScore: 1, patientRapportScore: 1, professionalismScore: 1 };
    await expectOk(await t.admin.put("/api/institute/rules").send({ ratingWeights }), "set weights");
    const rating = await expectOk(
      await t.supervisor.agent.post("/api/ratings").send({ caseId, planningScore: 5, sessionHandlingScore: 1, documentationScore: 1, patientRapportScore: 1, professionalismScore: 1 }),
      "rate",
    );
    expect(rating.overallScore).toBe(2.71); // (5·3 + 1·4) / 7
  });
});

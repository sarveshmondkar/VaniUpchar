import { describe, it, expect, beforeAll } from "vitest";
import { createInstitute, expectOk } from "./helpers.js";

// One case through the full SIH1714 lifecycle. Steps depend on each other, so they run in order.
describe("case lifecycle: allocate → plan → review → sessions → report → review → close", () => {
  let t; // institute with admin/coordinator/supervisor/therapist agents
  let patientId, caseId, planId, reportId;
  const sessionIds = [];

  beforeAll(async () => {
    t = await createInstitute("workflow");
  });

  it("coordinator registers a patient and a case", async () => {
    const patient = await expectOk(
      await t.coordinator.agent.post("/api/patients").send({ name: "Test Patient", phone: "9000000001", notes: "fake" }),
      "create patient",
    );
    patientId = patient.id;

    const created = await expectOk(
      await t.coordinator.agent.post("/api/cases").send({ patientId, chiefComplaint: "Test complaint" }),
      "create case",
    );
    caseId = created.id;
    expect(created.status).toBe("REGISTERED");
  });

  it("only coordinator/admin can allocate; allocation moves the case to ALLOCATED", async () => {
    const body = { therapistId: t.therapist.id, supervisorId: t.supervisor.id };
    expect((await t.therapist.agent.post(`/api/cases/${caseId}/allocate`).send(body)).status).toBe(403);

    const allocated = await expectOk(await t.coordinator.agent.post(`/api/cases/${caseId}/allocate`).send(body), "allocate");
    expect(allocated.status).toBe("ALLOCATED");
  });

  it("sessions are refused before a plan is approved", async () => {
    const res = await t.therapist.agent
      .post("/api/sessions")
      .send({ caseId, sessionDate: "2026-01-01", activitiesDone: "Early session" });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it("therapist drafts and submits a plan; supervisor requests changes, then approves", async () => {
    const goals = [{ description: "Produce /s/ in words", activities: [{ title: "Minimal pairs" }] }];
    const plan = await expectOk(await t.therapist.agent.post("/api/plans").send({ caseId, goals }), "create plan");
    planId = plan.id;
    await expectOk(await t.therapist.agent.post(`/api/plans/${planId}/submit`), "submit plan");

    // Changes requested need remarks.
    expect((await t.supervisor.agent.post(`/api/plans/${planId}/review`).send({ decision: "CHANGES_REQUESTED" })).status).toBe(400);
    await expectOk(
      await t.supervisor.agent.post(`/api/plans/${planId}/review`).send({ decision: "CHANGES_REQUESTED", remarks: "Add a target date" }),
      "request changes",
    );

    await expectOk(
      await t.therapist.agent.patch(`/api/plans/${planId}`).send({ goals: [{ ...goals[0], targetDate: "2027-01-01" }] }),
      "revise plan",
    );
    await expectOk(await t.therapist.agent.post(`/api/plans/${planId}/submit`), "resubmit plan");
    const approved = await expectOk(
      await t.supervisor.agent.post(`/api/plans/${planId}/review`).send({ decision: "APPROVED" }),
      "approve plan",
    );
    expect(approved.status).toBe("APPROVED");

    const caseRecord = await expectOk(await t.coordinator.agent.get(`/api/cases/${caseId}`), "get case");
    expect(caseRecord.status).toBe("ACTIVE");
  });

  it("a progress report needs 10 completed sessions", async () => {
    // A missed session does not count toward the threshold.
    await expectOk(
      await t.therapist.agent
        .post("/api/sessions")
        .send({ caseId, sessionDate: "2026-02-01", status: "MISSED", activitiesDone: "Patient absent" }),
      "missed session",
    );

    for (let day = 2; day <= 10; day++) {
      const s = await expectOk(
        await t.therapist.agent
          .post("/api/sessions")
          .send({ caseId, sessionDate: `2026-02-${String(day).padStart(2, "0")}`, durationMinutes: 45, activitiesDone: "Drills" }),
        `session ${day}`,
      );
      sessionIds.push(s.id);
    }

    const early = await t.therapist.agent.post("/api/reports").send({ caseId, summary: "Too early to report" });
    expect(early.status).toBe(400);

    const tenth = await expectOk(
      await t.therapist.agent.post("/api/sessions").send({ caseId, sessionDate: "2026-02-11", activitiesDone: "Drills" }),
      "session 10",
    );
    sessionIds.push(tenth.id);

    const report = await expectOk(
      await t.therapist.agent.post("/api/reports").send({ caseId, summary: "Ten sessions completed with progress." }),
      "create report",
    );
    reportId = report.id;
  });

  it("supervisor returns the report, then approves the resubmission; covered sessions are locked", async () => {
    await expectOk(await t.therapist.agent.post(`/api/reports/${reportId}/submit`), "submit report");

    const locked = await t.therapist.agent.patch(`/api/sessions/${sessionIds[0]}`).send({ observations: "late edit" });
    expect(locked.status).toBe(409);

    await expectOk(
      await t.supervisor.agent.post(`/api/reports/${reportId}/review`).send({ decision: "RETURNED", remarks: "Add goal detail" }),
      "return report",
    );
    await expectOk(
      await t.therapist.agent.patch(`/api/reports/${reportId}`).send({ goalsProgress: "Goal 1: 60% accuracy" }),
      "revise report",
    );
    await expectOk(await t.therapist.agent.post(`/api/reports/${reportId}/submit`), "resubmit report");
    const approved = await expectOk(
      await t.supervisor.agent.post(`/api/reports/${reportId}/review`).send({ decision: "APPROVED" }),
      "approve report",
    );
    expect(approved.status).toBe("APPROVED");

    const caseRecord = await expectOk(await t.coordinator.agent.get(`/api/cases/${caseId}`), "get case");
    expect(caseRecord.sessionsSinceLastReport).toBe(0);
  });

  it("supervisor closes the case as improved", async () => {
    const closed = await expectOk(
      await t.supervisor.agent.post(`/api/cases/${caseId}/close`).send({ status: "IMPROVED", reason: "Goals met" }),
      "close case",
    );
    expect(closed.status).toBe("IMPROVED");
    expect((await t.supervisor.agent.post(`/api/cases/${caseId}/close`).send({ status: "IMPROVED" })).status).toBe(409);
  });

  it("audit trail records the reviews atomically and redacts personal data", async () => {
    const approvals = await expectOk(await t.admin.get("/api/audit-logs?action=APPROVE&pageSize=50"), "audit approvals");
    expect(approvals.map((a) => a.entityId)).toEqual(expect.arrayContaining([planId, reportId]));

    const [patientCreate] = await expectOk(
      await t.admin.get(`/api/audit-logs?module=patients&action=CREATE&entityId=${patientId}`),
      "audit patient",
    );
    expect(patientCreate.newValuesJson).toContain("[REDACTED]");
    expect(patientCreate.newValuesJson).not.toContain("9000000001");
  });
});

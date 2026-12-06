import { describe, it, expect, beforeAll } from "vitest";
import prisma from "../src/config/prisma.js";
import { createInstitute, expectOk } from "./helpers.js";
import { clinicDay } from "../src/modules/appointments/appointment.service.js";

describe("dashboard charts data", () => {
  let t, other, caseId;
  const today = clinicDay(new Date()); // dashboard weeks follow clinic time

  beforeAll(async () => {
    [t, other] = await Promise.all([createInstitute("dash"), createInstitute("dash-other")]);
    const patient = await expectOk(await t.coordinator.agent.post("/api/patients").send({ name: "Dash Patient" }), "patient");
    caseId = (await expectOk(await t.coordinator.agent.post("/api/cases").send({ patientId: patient.id, chiefComplaint: "Stammer" }), "case")).id;
    await expectOk(await t.coordinator.agent.post(`/api/cases/${caseId}/allocate`).send({ therapistId: t.therapist.id, supervisorId: t.supervisor.id }), "allocate");
    const plan = await expectOk(await t.therapist.agent.post("/api/plans").send({ caseId, goals: [{ description: "Fluent phrases", activities: [{ title: "Easy onset" }] }] }), "plan");
    await expectOk(await t.therapist.agent.post(`/api/plans/${plan.id}/submit`), "submit");
    await expectOk(await t.supervisor.agent.post(`/api/plans/${plan.id}/review`).send({ decision: "APPROVED" }), "approve");
    await expectOk(await t.therapist.agent.post("/api/sessions").send({ caseId, sessionDate: today, activitiesDone: "Drills" }), "completed");
    await expectOk(await t.therapist.agent.post("/api/sessions").send({ caseId, sessionDate: today, status: "MISSED", activitiesDone: "Absent" }), "missed");
    await expectOk(await t.coordinator.agent.post("/api/appointments").send({ caseId, scheduledAt: new Date(Date.now() + 864e5).toISOString() }), "appointment");
  });

  it("therapist: 8 weeks of sessions with this week last, upcoming visits and rating criteria", async () => {
    const d = await expectOk(await t.therapist.agent.get("/api/dashboard"), "therapist dashboard");
    expect(d.activity).toHaveLength(8);
    expect(d.activity.at(-1)).toMatchObject({ COMPLETED: 1, MISSED: 1, CANCELLED: 0 });
    expect(d.upcoming.map((a) => a.case.id)).toEqual([caseId]);
    expect(Object.keys(d.myRating.criteria)).toHaveLength(5);
  });

  it("supervisor: open cases per therapist", async () => {
    const d = await expectOk(await t.supervisor.agent.get("/api/dashboard"), "supervisor dashboard");
    expect(d.team).toEqual([{ id: t.therapist.id, name: "Test THERAPIST", openCases: 1 }]);
  });

  it("coordinator: 6 months of intake; another institute sees none of it", async () => {
    const d = await expectOk(await t.coordinator.agent.get("/api/dashboard"), "coordinator dashboard");
    expect(d.intake).toHaveLength(6);
    expect(d.intake.at(-1).count).toBe(1);

    const o = await expectOk(await other.admin.get("/api/dashboard"), "other dashboard");
    expect(o.intake.at(-1).count).toBe(0);
    expect(o.activity.at(-1)).toMatchObject({ COMPLETED: 0, MISSED: 0 });
    expect(o.upcoming).toEqual([]);
  });

  it("counts a case created just after midnight clinic time in the new month", async () => {
    const before = (await expectOk(await t.coordinator.agent.get("/api/dashboard"), "before")).intake;
    const patient = await expectOk(await t.coordinator.agent.post("/api/patients").send({ name: "Midnight Patient" }), "patient");
    const c = await expectOk(await t.coordinator.agent.post("/api/cases").send({ patientId: patient.id, chiefComplaint: "Lisp" }), "case");
    // 00:30 on the 1st in India is still the previous month in UTC (18:00 the day before).
    await prisma.case.update({ where: { id: c.id }, data: { createdAt: new Date(`${today.slice(0, 7)}-01T00:30:00+05:30`) } });

    const after = (await expectOk(await t.coordinator.agent.get("/api/dashboard"), "after")).intake;
    expect(after.at(-1).count).toBe(before.at(-1).count + 1);
    expect(after.at(-2).count).toBe(before.at(-2).count);
  });
});

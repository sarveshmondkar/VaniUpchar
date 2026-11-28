import { describe, it, expect, beforeAll } from "vitest";
import prisma from "../src/config/prisma.js";
import { createInstitute, expectOk, skipPasswordChange } from "./helpers.js";

const PASSWORD = "Test-password-123";
const DAY = 864e5;
const nextHour = (days) => new Date(Math.ceil((Date.now() + days * DAY) / 36e5) * 36e5).toISOString();

describe("P2 fixes", () => {
  let t;

  beforeAll(async () => {
    t = await createInstitute("p2");
  });

  // Patient + case allocated to the institute's therapist; `active` also approves a plan so sessions can be logged.
  async function newCase(name, { active = false, therapistId = t.therapist.id, patient = {} } = {}) {
    const p = await expectOk(await t.coordinator.agent.post("/api/patients").send({ name, ...patient }), "patient");
    const c = await expectOk(await t.coordinator.agent.post("/api/cases").send({ patientId: p.id, chiefComplaint: "Speech delay" }), "case");
    await expectOk(await t.coordinator.agent.post(`/api/cases/${c.id}/allocate`).send({ therapistId, supervisorId: t.supervisor.id }), "allocate");
    if (active) {
      const plan = await expectOk(await t.therapist.agent.post("/api/plans").send({ caseId: c.id, goals: [{ description: "Two-word phrases", activities: [{ title: "Picture naming" }] }] }), "plan");
      await expectOk(await t.therapist.agent.post(`/api/plans/${plan.id}/submit`), "submit");
      await expectOk(await t.supervisor.agent.post(`/api/plans/${plan.id}/review`).send({ decision: "APPROVED" }), "approve");
    }
    return { patientId: p.id, caseId: c.id };
  }

  it("sessions can be searched by patient and filtered by date", async () => {
    const meera = await newCase("Meera Kulkarni", { active: true });
    const rohan = await newCase("Rohan Desai", { active: true });
    await expectOk(await t.therapist.agent.post("/api/sessions").send({ caseId: meera.caseId, sessionDate: "2026-03-02", activitiesDone: "Naming" }), "s1");
    await expectOk(await t.therapist.agent.post("/api/sessions").send({ caseId: meera.caseId, sessionDate: "2026-04-10", activitiesDone: "Naming" }), "s2");
    await expectOk(await t.therapist.agent.post("/api/sessions").send({ caseId: rohan.caseId, sessionDate: "2026-03-05", activitiesDone: "Naming" }), "s3");

    const byName = await expectOk(await t.coordinator.agent.get("/api/sessions?search=meera"), "search");
    expect(byName.map((s) => s.case.patient.name)).toEqual(["Meera Kulkarni", "Meera Kulkarni"]);
    const march = await expectOk(await t.coordinator.agent.get("/api/sessions?from=2026-03-01&to=2026-03-31"), "dates");
    expect(march.map((s) => s.case.patient.name).sort()).toEqual(["Meera Kulkarni", "Rohan Desai"]);
  });

  it("records clinical background and consent; the therapist sees precautions on the case", async () => {
    const { patientId, caseId } = await newCase("Kabir Shah", {
      patient: { precautions: "Seizure disorder; avoid flashing lights", hearingStatus: "HEARING_AID", consentGivenBy: "Neha Shah (mother)" },
    });
    let p = await prisma.patient.findUnique({ where: { id: patientId } });
    expect(p.consentRecordedAt).not.toBeNull();

    await expectOk(await t.coordinator.agent.patch(`/api/patients/${patientId}`).send({ medicalHistory: "Febrile seizures at 2 years" }), "unrelated edit");
    const after = await prisma.patient.findUnique({ where: { id: patientId } });
    expect(after.consentRecordedAt).toEqual(p.consentRecordedAt); // untouched when consent isn't changed

    await expectOk(await t.coordinator.agent.patch(`/api/patients/${patientId}`).send({ consentGivenBy: null }), "withdraw");
    p = await prisma.patient.findUnique({ where: { id: patientId } });
    expect(p.consentRecordedAt).toBeNull();

    expect((await t.coordinator.agent.patch(`/api/patients/${patientId}`).send({ hearingStatus: "LOUD" })).status).toBe(400);
    const c = await expectOk(await t.therapist.agent.get(`/api/cases/${caseId}`), "case");
    expect(c.patient.precautions).toContain("flashing lights");
  });

  it("the case's therapist records assessments; others can read but not write", async () => {
    const { caseId } = await newCase("Ira Menon");
    const body = {
      assessedAt: "2026-05-02",
      caseHistory: "Few words at 3 years",
      hearingScreen: "PASS",
      tests: [{ name: "REEL-3", score: "Receptive 78", interpretation: "Mild delay" }],
      impressions: "Mild-moderate expressive language delay",
    };
    expect((await t.supervisor.agent.post(`/api/cases/${caseId}/assessments`).send(body)).status).toBe(403);
    expect((await t.therapist.agent.post(`/api/cases/${caseId}/assessments`).send({ ...body, assessedAt: nextHour(3) })).status).toBe(400);

    const first = await expectOk(await t.therapist.agent.post(`/api/cases/${caseId}/assessments`).send(body), "initial");
    expect(first.kind).toBe("INITIAL");
    await expectOk(await t.therapist.agent.post(`/api/cases/${caseId}/assessments`).send({ ...body, kind: "REASSESSMENT", assessedAt: "2026-08-01", impressions: "Improving" }), "re");

    const list = await expectOk(await t.supervisor.agent.get(`/api/cases/${caseId}/assessments`), "list");
    expect(list.map((a) => a.kind)).toEqual(["REASSESSMENT", "INITIAL"]);
    expect(list[1].tests[0].name).toBe("REEL-3");

    const fixed = await expectOk(await t.therapist.agent.patch(`/api/cases/${caseId}/assessments/${first.id}`).send({ impressions: "Moderate expressive language delay" }), "fix");
    expect(fixed.impressions).toBe("Moderate expressive language delay");
  });

  it("checks a patient in for today's visit and tells the therapist", async () => {
    const { caseId } = await newCase("Arjun Pillai");
    // Starting now is always "today" in clinic time.
    const today = await prisma.appointment.create({
      data: { instituteId: (await prisma.case.findUnique({ where: { id: caseId } })).instituteId, caseId, therapistId: t.therapist.id, createdById: t.coordinator.id, scheduledAt: new Date() },
    });
    const arrived = await expectOk(await t.coordinator.agent.post(`/api/appointments/${today.id}/arrived`), "arrive");
    expect(arrived.arrivedAt).not.toBeNull();
    expect((await t.coordinator.agent.post(`/api/appointments/${today.id}/arrived`)).status).toBe(409);
    const note = await prisma.notification.findFirst({ where: { type: "PATIENT_ARRIVED", userId: t.therapist.id } });
    expect(note.title).toContain("Arjun Pillai");

    const later = await expectOk(await t.coordinator.agent.post("/api/appointments").send({ caseId, scheduledAt: nextHour(3) }), "future visit");
    expect((await t.coordinator.agent.post(`/api/appointments/${later.id}/arrived`)).status).toBe(409);
  });

  it("the database refuses two overlapping bookings made at the same moment", async () => {
    const a = await newCase("Race One");
    const b = await newCase("Race Two");
    const at = nextHour(5);
    const results = await Promise.all([
      t.coordinator.agent.post("/api/appointments").send({ caseId: a.caseId, scheduledAt: at }),
      t.coordinator.agent.post("/api/appointments").send({ caseId: b.caseId, scheduledAt: at }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await prisma.appointment.count({ where: { therapistId: t.therapist.id, scheduledAt: new Date(at), status: "SCHEDULED" } })).toBe(1);
  });

  it("re-allocation cancels a visit that would double-book the new therapist", async () => {
    const email = `p2.ther2.${Date.now()}@example.test`;
    const therapist2 = await expectOk(await t.admin.post("/api/users").send({ name: "Busy Therapist", email, password: PASSWORD, roleId: t.roleId("THERAPIST") }), "therapist 2");
    await skipPasswordChange(therapist2.id);
    const at = nextHour(6);
    const theirs = await newCase("Already Booked", { therapistId: therapist2.id });
    await expectOk(await t.coordinator.agent.post("/api/appointments").send({ caseId: theirs.caseId, scheduledAt: at }), "their visit");
    const moving = await newCase("Moving Case");
    const visit = await expectOk(await t.coordinator.agent.post("/api/appointments").send({ caseId: moving.caseId, scheduledAt: at }), "moving visit");

    const res = await expectOk(
      await t.coordinator.agent.post(`/api/cases/${moving.caseId}/allocate`).send({ therapistId: therapist2.id, supervisorId: t.supervisor.id }),
      "re-allocate",
    );
    expect(res.movedVisits).toBe(0);
    expect(res.visitClashes[0]).toMatchObject({ id: visit.id });
    expect(res.visitClashes[0].problem).toContain("rebook");
    expect((await prisma.appointment.findUnique({ where: { id: visit.id } })).status).toBe("CANCELLED");
  });
});

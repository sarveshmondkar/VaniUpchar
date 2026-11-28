import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import prisma from "../src/config/prisma.js";
import { clinicTime } from "../src/modules/appointments/appointment.service.js";
import { createInstitute, expectOk, loginAs, skipPasswordChange } from "./helpers.js";

const PASSWORD = "Test-password-123";
const DAY = 864e5;

describe("staff changes respect role rank", () => {
  let t, manager, adminId, coordinatorRoleId;

  beforeAll(async () => {
    t = await createInstitute("rank");
    adminId = (await expectOk(await t.admin.get("/api/auth/me"), "me")).id;
    coordinatorRoleId = t.roleId("COORDINATOR");

    // An office manager (rank 15, below Coordinator's 10) who was given full staff permissions.
    const role = await expectOk(await t.admin.post("/api/roles").send({ name: "Office manager", code: "OFFICE_MANAGER", rank: 15 }), "role");
    await expectOk(
      await t.admin.put(`/api/roles/${role.id}/permissions`).send({ permissions: [{ module: "users", canView: true, canCreate: true, canEdit: true, canDelete: true }] }),
      "grant users",
    );
    const email = `manager.${Date.now()}@example.test`;
    const created = await expectOk(await t.admin.post("/api/users").send({ name: "Office Manager", email, password: PASSWORD, roleId: role.id }), "manager");
    await skipPasswordChange(created.id);
    manager = await loginAs(email);
  });

  it("can't create, promote, deactivate or reset anyone at or above their rank", async () => {
    const adminRoleId = t.roleId("ADMIN");
    const newAdmin = await manager.post("/api/users").send({ name: "Sneaky Admin", email: `sneaky.${Date.now()}@example.test`, password: PASSWORD, roleId: adminRoleId });
    expect(newAdmin.status).toBe(403);

    // Therapist (rank 30) is below the manager: allowed.
    const therapist = await expectOk(
      await manager.post("/api/users").send({ name: "New Therapist", email: `new.ther.${Date.now()}@example.test`, password: PASSWORD, roleId: t.roleId("THERAPIST") }),
      "manager creates therapist",
    );
    expect((await manager.patch(`/api/users/${therapist.id}`).send({ roleId: adminRoleId })).status).toBe(403);
    expect((await manager.patch(`/api/users/${therapist.id}`).send({ roleId: coordinatorRoleId })).status).toBe(403);

    expect((await manager.delete(`/api/users/${adminId}`)).status).toBe(403);
    expect((await manager.patch(`/api/users/${t.coordinator.id}`).send({ name: "Renamed" })).status).toBe(403);
    expect((await manager.post(`/api/users/${adminId}/reset-password`).send({ password: "Another-pass-1" })).status).toBe(403);

    const admin = await prisma.user.findUnique({ where: { id: adminId }, select: { isActive: true } });
    expect(admin.isActive).toBe(true);
  });
});

describe("admin password reset", () => {
  let t, therapistEmail;

  beforeAll(async () => {
    t = await createInstitute("reset");
    therapistEmail = (await prisma.user.findUnique({ where: { id: t.therapist.id }, select: { email: true } })).email;
  });

  it("replaces the password and signs the person out", async () => {
    expect((await t.therapist.agent.post(`/api/users/${t.coordinator.id}/reset-password`).send({ password: "Whatever-123" })).status).toBe(403);
    expect((await t.admin.post(`/api/users/${t.therapist.id}/reset-password`).send({ password: "short" })).status).toBe(400);

    await expectOk(await t.admin.post(`/api/users/${t.therapist.id}/reset-password`).send({ password: "Fresh-start-2026" }), "reset");
    expect((await t.therapist.agent.post("/api/auth/refresh")).status).toBe(401); // old session is gone

    expect((await request(app).post("/api/auth/login").send({ email: therapistEmail, password: PASSWORD })).status).toBe(401);
    await loginAs(therapistEmail, "Fresh-start-2026");

    const adminId = (await expectOk(await t.admin.get("/api/auth/me"), "me")).id;
    expect((await t.admin.post(`/api/users/${adminId}/reset-password`).send({ password: "Self-reset-123" })).status).toBe(400);
  });
});

describe("patients are scoped to the user's cases", () => {
  let t, mine, other;

  beforeAll(async () => {
    t = await createInstitute("patient-scope");
    mine = await expectOk(await t.coordinator.agent.post("/api/patients").send({ name: "On My Caseload" }), "patient 1");
    other = await expectOk(await t.coordinator.agent.post("/api/patients").send({ name: "Not My Patient", phone: "9000000999" }), "patient 2");
    const c = await expectOk(await t.coordinator.agent.post("/api/cases").send({ patientId: mine.id, chiefComplaint: "Lisp" }), "case");
    await expectOk(await t.coordinator.agent.post(`/api/cases/${c.id}/allocate`).send({ therapistId: t.therapist.id, supervisorId: t.supervisor.id }), "allocate");
  });

  it("therapists and supervisors see only patients on their cases", async () => {
    for (const [who, agent] of [["therapist", t.therapist.agent], ["supervisor", t.supervisor.agent]]) {
      const list = await expectOk(await agent.get("/api/patients?pageSize=100"), `${who} list`);
      expect(list.map((p) => p.id), who).toEqual([mine.id]);
      expect((await agent.get(`/api/patients/${other.id}`)).status, who).toBe(404);
      await expectOk(await agent.get(`/api/patients/${mine.id}`), `${who} own patient`);
    }
  });

  it("coordinators still see everyone", async () => {
    const list = await expectOk(await t.coordinator.agent.get("/api/patients?pageSize=100"), "coordinator list");
    expect(list.map((p) => p.id).sort()).toEqual([mine.id, other.id].sort());
  });
});

describe("re-allocating a case moves its booked visits", () => {
  let t, caseId, therapist2, visits;

  beforeAll(async () => {
    t = await createInstitute("realloc");
    const patient = await expectOk(await t.coordinator.agent.post("/api/patients").send({ name: "Moving Patient" }), "patient");
    caseId = (await expectOk(await t.coordinator.agent.post("/api/cases").send({ patientId: patient.id, chiefComplaint: "Voice" }), "case")).id;
    await expectOk(await t.coordinator.agent.post(`/api/cases/${caseId}/allocate`).send({ therapistId: t.therapist.id, supervisorId: t.supervisor.id }), "allocate");

    const email = `ther2.${Date.now()}@example.test`;
    therapist2 = await expectOk(await t.admin.post("/api/users").send({ name: "Second Therapist", email, password: PASSWORD, roleId: t.roleId("THERAPIST") }), "therapist 2");

    // Two visits on consecutive days; the second therapist only works on the first visit's weekday.
    const first = new Date(Math.ceil((Date.now() + 2 * DAY) / 36e5) * 36e5);
    const second = new Date(first.getTime() + DAY);
    visits = [];
    for (const at of [first, second]) {
      visits.push((await expectOk(await t.coordinator.agent.post("/api/appointments").send({ caseId, scheduledAt: at.toISOString() }), "visit")).id);
    }
    await expectOk(
      await t.admin.put(`/api/appointments/working-hours/${therapist2.id}`).send({ slots: [{ weekday: clinicTime(first).weekday, startMinute: 0, endMinute: 1440 }] }),
      "hours",
    );
  });

  it("hands future visits to the new therapist and reports the ones that don't fit", async () => {
    const res = await expectOk(
      await t.coordinator.agent.post(`/api/cases/${caseId}/allocate`).send({ therapistId: therapist2.id, supervisorId: t.supervisor.id }),
      "re-allocate",
    );
    expect(res.movedVisits).toBe(2);
    expect(res.visitClashes.map((c) => c.id)).toEqual([visits[1]]);
    expect(res.visitClashes[0].problem).toContain("working hours");

    const rows = await prisma.appointment.findMany({ where: { id: { in: visits } } });
    expect(rows.every((a) => a.therapistId === therapist2.id && a.reminderSentAt === null)).toBe(true);

    const notes = await prisma.notification.findMany({ where: { type: "APPOINTMENTS_MOVED", instituteId: rows[0].instituteId }, select: { userId: true } });
    expect(notes.map((n) => n.userId).sort()).toEqual([t.therapist.id, therapist2.id].sort());
  });
});

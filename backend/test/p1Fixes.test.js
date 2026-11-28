import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import prisma from "../src/config/prisma.js";
import { createInstitute, expectOk, loginAs } from "./helpers.js";

const PASSWORD = "Test-password-123";
const DAY = 864e5;
const inTwoDays = () => new Date(Math.ceil((Date.now() + 2 * DAY) / 36e5) * 36e5).toISOString();

describe("P1 fixes", () => {
  let t, adminEmail;

  beforeAll(async () => {
    t = await createInstitute("p1");
    adminEmail = (await expectOk(await t.admin.get("/api/auth/me"), "me")).email;
  });

  async function allocatedCase(name) {
    const patient = await expectOk(await t.coordinator.agent.post("/api/patients").send({ name }), "patient");
    const c = await expectOk(await t.coordinator.agent.post("/api/cases").send({ patientId: patient.id, chiefComplaint: "Stammering" }), "case");
    await expectOk(await t.coordinator.agent.post(`/api/cases/${c.id}/allocate`).send({ therapistId: t.therapist.id, supervisorId: t.supervisor.id }), "allocate");
    const visit = await expectOk(await t.coordinator.agent.post("/api/appointments").send({ caseId: c.id, scheduledAt: inTwoDays() }), "visit");
    return { caseId: c.id, visitId: visit.id };
  }

  it("closing a case cancels its booked visits and keeps the discharge summary", async () => {
    const { caseId, visitId } = await allocatedCase("Closing Patient");
    const closed = await expectOk(
      await t.coordinator.agent.post(`/api/cases/${caseId}/close`).send({ status: "DISCONTINUED", reason: "Family moved away", dischargeSummary: "Goals achieved:\n1. Easy onset" }),
      "close",
    );
    expect(closed.cancelledVisits).toBe(1);
    expect(closed.dischargeSummary).toContain("Easy onset");
    const visit = await prisma.appointment.findUnique({ where: { id: visitId } });
    expect(visit).toMatchObject({ status: "CANCELLED", cancelReason: "Case closed (discontinued)" });
  });

  it("deleting a case cancels its booked visits", async () => {
    const { caseId, visitId } = await allocatedCase("Deleted Case Patient");
    await expectOk(await t.admin.delete(`/api/cases/${caseId}`), "delete");
    expect((await prisma.appointment.findUnique({ where: { id: visitId } })).status).toBe("CANCELLED");
  });

  it("renders the discharge template with section titles", async () => {
    const { caseId } = await allocatedCase("Discharge Draft Patient");
    const templates = await expectOk(await t.coordinator.agent.get("/api/report-templates?reportType=DISCHARGE"), "templates");
    const draft = await expectOk(await t.coordinator.agent.post(`/api/report-templates/${templates.items[0].id}/render`).send({ caseId }), "render");
    expect(draft.text).toContain("Presenting needs and outcomes:\nStammering");
    expect(draft.text).toContain("Goals achieved:");
  });

  it("matches emails without regard to case or spaces", async () => {
    await loginAs(`  ${adminEmail.toUpperCase()} `);
    const created = await expectOk(
      await t.admin.post("/api/users").send({ name: "Mixed Case", email: `Mixed.Case.${Date.now()}@Example.TEST`, password: PASSWORD, roleId: t.roleId("THERAPIST") }),
      "create",
    );
    expect(created.email).toBe(created.email.toLowerCase());
    const again = await t.admin.post("/api/users").send({ name: "Same Person", email: created.email.toUpperCase(), password: PASSWORD, roleId: t.roleId("THERAPIST") });
    expect(again.status).toBe(409);
  });

  it("a temporary password must be changed before anything else", async () => {
    const email = `temp.${Date.now()}@example.test`;
    const user = await expectOk(await t.admin.post("/api/users").send({ name: "New Starter", email, password: PASSWORD, roleId: t.roleId("THERAPIST") }), "create");
    const agent = await loginAs(email);

    expect((await expectOk(await agent.get("/api/auth/me"), "me")).mustChangePassword).toBe(true);
    const blocked = await agent.get("/api/cases");
    expect(blocked.status).toBe(403);
    expect(blocked.body.message).toContain("temporary password");

    expect((await agent.post("/api/auth/change-password").send({ currentPassword: PASSWORD, newPassword: PASSWORD })).status).toBe(400);
    await expectOk(await agent.post("/api/auth/change-password").send({ currentPassword: PASSWORD, newPassword: "My-own-password-1" }), "change");
    await expectOk(await agent.get("/api/cases"), "cases after change"); // same session keeps working

    await expectOk(await t.admin.post(`/api/users/${user.id}/reset-password`).send({ password: "Temp-again-123" }), "reset");
    expect((await prisma.user.findUnique({ where: { id: user.id } })).mustChangePassword).toBe(true);
  });

  it("warns about a likely duplicate patient until confirmed", async () => {
    const body = { name: "Asha Rao", dateOfBirth: "2018-04-02", guardianPhone: "9000012345" };
    await expectOk(await t.coordinator.agent.post("/api/patients").send(body), "first");

    const dup = await t.coordinator.agent.post("/api/patients").send({ ...body, name: " asha rao" });
    expect(dup.status).toBe(409);
    expect(dup.body.details.duplicates).toHaveLength(1);

    const sameNameOtherChild = await t.coordinator.agent.post("/api/patients").send({ name: "Asha Rao", dateOfBirth: "2016-01-01" });
    expect(sameNameOtherChild.status).toBe(201);

    await expectOk(await t.coordinator.agent.post("/api/patients").send({ ...body, confirmDuplicate: true }), "confirmed");
  });

  it("logs record views and failed sign-ins", async () => {
    const patient = await expectOk(await t.coordinator.agent.post("/api/patients").send({ name: "Viewed Patient" }), "patient");
    await expectOk(await t.coordinator.agent.get(`/api/patients/${patient.id}`), "view");
    const view = await prisma.auditLog.findFirst({ where: { action: "VIEW", entityId: patient.id } });
    expect(view.userId).toBe(t.coordinator.id);

    expect((await request(app).post("/api/auth/login").send({ email: adminEmail, password: "wrong-password" })).status).toBe(401);
    const failed = await prisma.auditLog.findFirst({ where: { action: "LOGIN_FAILED", user: { email: adminEmail } } });
    expect(failed).not.toBeNull();
  });
});

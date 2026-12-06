import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import prisma from "../src/config/prisma.js";
import { env } from "../src/config/env.js";
import { sendEmail } from "../src/utils/email.js";
import { sendDueReminders } from "../src/modules/appointments/appointment.service.js";
import { createInstitute, expectOk } from "./helpers.js";

const PASSWORD = "Test-password-123";
const ok = () => new Response(JSON.stringify({ id: "email-1" }), { status: 200 });
const fail = (status, name) => new Response(JSON.stringify({ statusCode: status, name, message: name }), { status });

describe("password reset, reminders and sending rules (Resend)", () => {
  const saved = { ...env.email };
  let t, therapistEmail, fetchSpy;
  const sentTo = () => fetchSpy.mock.calls.map(([, init]) => JSON.parse(init.body).to[0]);
  const lastBody = () => JSON.parse(fetchSpy.mock.calls.at(-1)[1].body);
  const lastHeaders = () => fetchSpy.mock.calls.at(-1)[1].headers;

  beforeAll(async () => {
    t = await createInstitute("email-flows"); // before email is switched on, so the admin is ready to use
    therapistEmail = (await prisma.user.findUnique({ where: { id: t.therapist.id } })).email;
    Object.assign(env.email, { resendApiKey: "re_test_key", appUrl: "https://app.example" });
    fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => ok());
  });
  afterAll(() => {
    Object.assign(env.email, saved);
    fetchSpy.mockRestore();
  });
  beforeEach(() => {
    fetchSpy.mockReset();
    fetchSpy.mockImplementation(async () => ok());
  });

  it("emails a one-hour reset link and sets the new password from it", async () => {
    expect((await request(app).post("/api/auth/forgot-password").send({ email: "nobody@example.test" })).status).toBe(200);
    expect(fetchSpy).not.toHaveBeenCalled();

    expect((await request(app).post("/api/auth/forgot-password").send({ email: therapistEmail.toUpperCase() })).status).toBe(200);
    expect(sentTo()).toEqual([therapistEmail]);
    expect(lastBody().subject).toBe("Reset your VaniUpchar password");
    expect(lastHeaders()["Idempotency-Key"]).toMatch(/^password-reset\/[0-9a-f]{32}$/);
    const token = lastBody().text.match(/reset-password\?token=([\w-]+)/)[1];

    expect((await request(app).post("/api/auth/reset-password").send({ token, password: "short" })).status).toBe(400);
    await expectOk(await request(app).post("/api/auth/reset-password").send({ token, password: "Brand-new-pass-1" }), "reset");
    expect((await request(app).post("/api/auth/reset-password").send({ token, password: "Another-pass-22" })).status).toBe(400); // single use
    expect((await t.therapist.agent.post("/api/auth/refresh")).status).toBe(401); // signed out everywhere
    expect((await request(app).post("/api/auth/login").send({ email: therapistEmail, password: PASSWORD })).status).toBe(401);
    expect((await request(app).post("/api/auth/login").send({ email: therapistEmail, password: "Brand-new-pass-1" })).status).toBe(200);
  });

  it("refuses an expired reset link", async () => {
    await request(app).post("/api/auth/forgot-password").send({ email: therapistEmail });
    const token = lastBody().text.match(/token=([\w-]+)/)[1];
    await prisma.user.update({ where: { email: therapistEmail }, data: { passwordResetExpiresAt: new Date(Date.now() - 1000) } });
    expect((await request(app).post("/api/auth/reset-password").send({ token, password: "Late-pass-1234" })).status).toBe(400);
  });

  it("says reset by email isn't available when Resend isn't set up", async () => {
    env.email.resendApiKey = "";
    const res = await request(app).post("/api/auth/forgot-password").send({ email: therapistEmail });
    env.email.resendApiKey = "re_test_key";
    expect(res.status).toBe(503);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("retries network errors, 429 and 5xx, but not other errors", async () => {
    fetchSpy.mockImplementationOnce(async () => { throw new TypeError("fetch failed"); }).mockImplementationOnce(async () => fail(503, "service_unavailable"));
    await expect(sendEmail({ to: "a@example.test", subject: "s", text: "t", html: "h" })).resolves.toBe("email-1");
    expect(fetchSpy).toHaveBeenCalledTimes(3);

    fetchSpy.mockReset();
    fetchSpy.mockImplementation(async () => fail(403, "validation_error"));
    await expect(sendEmail({ to: "a@example.test", subject: "s", text: "t", html: "h" })).rejects.toThrow("Resend 403 validation_error");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("emails the therapist a reminder for tomorrow's visit, once", async () => {
    const patient = await expectOk(await t.coordinator.agent.post("/api/patients").send({ name: "Reminder Patient" }), "patient");
    const c = await expectOk(await t.coordinator.agent.post("/api/cases").send({ patientId: patient.id, chiefComplaint: "Voice" }), "case");
    await expectOk(await t.coordinator.agent.post(`/api/cases/${c.id}/allocate`).send({ therapistId: t.therapist.id, supervisorId: t.supervisor.id }), "allocate");
    const visit = await expectOk(await t.coordinator.agent.post("/api/appointments").send({ caseId: c.id, scheduledAt: new Date(Date.now() + 3 * 36e5).toISOString() }), "visit");

    await sendDueReminders();
    const mine = fetchSpy.mock.calls.filter(([, init]) => init.headers["Idempotency-Key"] === `appointment-reminder/${visit.id}/${new Date(visit.scheduledAt).getTime()}`);
    expect(mine).toHaveLength(1);
    const body = JSON.parse(mine[0][1].body);
    expect(body.to).toEqual([therapistEmail]);
    expect(body.subject).toContain("Reminder Patient");
    expect(body.text).toContain("https://app.example/#/appointments");

    fetchSpy.mockClear();
    await sendDueReminders(); // already reminded: no second email
    expect(fetchSpy.mock.calls.filter(([, init]) => init.headers["Idempotency-Key"]?.includes(visit.id))).toHaveLength(0);
  });
});

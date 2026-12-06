import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import prisma from "../src/config/prisma.js";
import { env } from "../src/config/env.js";

const PASSWORD = "Test-password-123";

describe("email verification for new institutes (Resend)", () => {
  const saved = { ...env.email };
  let send; // fake Resend API: records each request
  let resendStatus = 200;

  beforeAll(() => {
    Object.assign(env.email, { resendApiKey: "re_test_key", from: "VaniUpchar <hello@clinic.example>", appUrl: "https://app.example" });
    send = vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      resendStatus === 200
        ? new Response(JSON.stringify({ id: "email-1" }), { status: 200, headers: { "Content-Type": "application/json" } })
        : new Response(JSON.stringify({ statusCode: 403, name: "validation_error", message: "You can only send testing emails to your own email address" }), { status: 403 }),
    );
  });
  afterAll(() => {
    Object.assign(env.email, saved);
    send.mockRestore();
  });
  beforeEach(() => {
    send.mockClear();
    resendStatus = 200;
  });

  const register = (email, adminName = "Asha Admin") =>
    request(app).post("/api/auth/register").send({ instituteName: "Verify Clinic", adminName, email, password: PASSWORD });
  const login = (email) => request(app).post("/api/auth/login").send({ email, password: PASSWORD });
  const lastToken = () => JSON.parse(send.mock.calls.at(-1)[1].body).text.match(/token=([\w-]+)/)[1];

  it("registers without signing in and emails a confirmation link", async () => {
    const email = `verify.${Date.now()}@example.test`;
    const res = await register(email, "Asha <b>Admin</b>");
    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ verificationRequired: true, email, emailSent: true });
    expect(res.headers["set-cookie"]).toBeUndefined();

    const [url, init] = send.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers.Authorization).toBe("Bearer re_test_key");
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ from: "VaniUpchar <hello@clinic.example>", to: [email], subject: "Confirm your email for VaniUpchar" });
    expect(body.text).toContain("https://app.example/#/verify-email?token=");
    expect(body.html).toContain("Asha &lt;b&gt;Admin&lt;/b&gt;"); // names are escaped in the HTML

    const blocked = await login(email);
    expect(blocked.status).toBe(403);
    expect(blocked.body.details.code).toBe("EMAIL_NOT_VERIFIED");

    const token = lastToken();
    expect((await request(app).post("/api/auth/verify-email").send({ token: "x".repeat(43) })).status).toBe(400);
    expect((await request(app).post("/api/auth/verify-email").send({ token })).status).toBe(200);
    expect((await request(app).post("/api/auth/verify-email").send({ token })).status).toBe(200); // a second click still says confirmed
    expect((await login(email)).status).toBe(200);
  });

  it("a new link replaces the old one; unknown or verified emails get the same answer and no email", async () => {
    const email = `resend.${Date.now()}@example.test`;
    await register(email);
    const first = lastToken();

    const again = await request(app).post("/api/auth/resend-verification").send({ email: email.toUpperCase() });
    expect(again.status).toBe(200);
    expect(send).toHaveBeenCalledTimes(2);
    const second = lastToken();
    expect((await request(app).post("/api/auth/verify-email").send({ token: first })).status).toBe(400);
    expect((await request(app).post("/api/auth/verify-email").send({ token: second })).status).toBe(200);

    send.mockClear();
    for (const who of [email, "nobody@example.test"]) {
      const res = await request(app).post("/api/auth/resend-verification").send({ email: who });
      expect(res.status).toBe(200);
    }
    expect(send).not.toHaveBeenCalled();
  });

  it("expired links are refused", async () => {
    const email = `expired.${Date.now()}@example.test`;
    await register(email);
    const token = lastToken();
    await prisma.user.update({ where: { email }, data: { emailVerifyExpiresAt: new Date(Date.now() - 1000) } });
    expect((await request(app).post("/api/auth/verify-email").send({ token })).status).toBe(400);
  });

  it("still creates the institute when Resend refuses, and says the email wasn't sent", async () => {
    resendStatus = 403;
    const email = `refused.${Date.now()}@example.test`;
    const res = await register(email);
    expect(res.status).toBe(201);
    expect(res.body.data.emailSent).toBe(false);
    expect(await prisma.user.count({ where: { email, emailVerifiedAt: null } })).toBe(1);
  });
});

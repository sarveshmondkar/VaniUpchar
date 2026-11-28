import request from "supertest";
import app from "../src/app.js";
import prisma from "../src/config/prisma.js";

const PASSWORD = "Test-password-123";
let counter = 0;
const unique = (prefix) => `${prefix}-${Date.now()}-${++counter}`;

// supertest agent that keeps the auth cookies between requests.
export async function loginAs(email, password = PASSWORD) {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/login").send({ email, password });
  if (res.status !== 200) throw new Error(`login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  return agent;
}

async function expectOk(res, label) {
  if (res.status >= 300) throw new Error(`${label} failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data;
}

// Staff created by an admin must change their temporary password first; fixtures skip that step.
export const skipPasswordChange = (userId) => prisma.user.update({ where: { id: userId }, data: { mustChangePassword: false } });

// Registers an institute and creates one user per role. All names and contacts are fake.
export async function createInstitute(name) {
  const tag = unique(name);
  const adminEmail = `admin.${tag}@example.test`;
  await expectOk(
    await request(app).post("/api/auth/register").send({
      instituteName: `Institute ${tag}`,
      adminName: "Test Admin",
      email: adminEmail,
      password: PASSWORD,
    }),
    "register",
  );
  const admin = await loginAs(adminEmail);

  const roles = await expectOk(await admin.get("/api/roles"), "list roles");
  const roleId = (code) => roles.find((r) => r.code === code).id;

  const users = {};
  for (const code of ["COORDINATOR", "SUPERVISOR", "THERAPIST"]) {
    const email = `${code.toLowerCase()}.${tag}@example.test`;
    const user = await expectOk(
      await admin.post("/api/users").send({ name: `Test ${code}`, email, password: PASSWORD, roleId: roleId(code) }),
      `create ${code}`,
    );
    await skipPasswordChange(user.id);
    users[code] = { id: user.id, agent: await loginAs(email) };
  }

  return {
    admin,
    coordinator: users.COORDINATOR,
    supervisor: users.SUPERVISOR,
    therapist: users.THERAPIST,
    roleId,
    expectOk,
  };
}

export { expectOk };

// Optional convenience seed for local development.
// Run with: npm run seed
import bcrypt from "bcryptjs";
import prisma from "../src/config/prisma.js";
import { registerInstitute } from "../src/modules/auth/auth.service.js";

const DEMO_PASSWORD = "ChangeMe123!";

async function main() {
  const adminEmail = "admin@demo-institute.test";
  const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (existing) {
    console.log("Demo institute already exists, skipping.");
    return;
  }

  console.log("Creating demo institute + admin account...");
  const result = await registerInstitute({
    instituteName: "Demo Rehabilitation Institute",
    instituteEmail: "contact@demo-institute.test",
    adminName: "Demo Admin",
    email: adminEmail,
    password: DEMO_PASSWORD,
  });

  const instituteId = result.user.instituteId;
  const roles = await prisma.role.findMany({ where: { instituteId } });
  const roleId = (code) => roles.find((r) => r.code === code).id;
  const password = await bcrypt.hash(DEMO_PASSWORD, 10);

  const demoStaff = [
    { name: "Demo Coordinator", email: "coordinator@demo-institute.test", code: "COORDINATOR" },
    { name: "Dr. Demo Supervisor", email: "supervisor@demo-institute.test", code: "SUPERVISOR", qualification: "M.ASLP" },
    { name: "Demo Therapist", email: "therapist@demo-institute.test", code: "THERAPIST", qualification: "B.ASLP Intern" },
  ];
  for (const s of demoStaff) {
    await prisma.user.create({
      data: {
        instituteId,
        roleId: roleId(s.code),
        name: s.name,
        email: s.email, 
        password,
        qualification: s.qualification,
      },
    });
  }

  console.log("Demo accounts created (password for all: " + DEMO_PASSWORD + "):");
  console.log("  admin@demo-institute.test");
  demoStaff.forEach((s) => console.log("  " + s.email));
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

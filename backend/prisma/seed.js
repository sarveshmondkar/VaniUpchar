/**
 * VaniUpchar demo seed.
 * Run with: npm run seed
 *
 * Creates an institute, demo users, reference data and linked clinical
 * records for the main app workflows. Safe to rerun: demo records are found
 * by stable identifiers and existing accounts/customized records are kept.
 */
import bcrypt from 'bcryptjs';
import prisma from '../src/config/prisma.js';
import { registerInstitute } from '../src/modules/auth/auth.service.js';
import { MASTER_TYPES } from '../src/constants/masterTypes.js';
import { SYSTEM_REPORT_TEMPLATES } from '../src/constants/reportTemplates.js';

const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || 'ChangeMe123!';
const DEMO_INSTITUTE = {
  name: 'Demo Rehabilitation Institute',
  email: 'contact@demo-institute.test',
};
const DEMO_ADMIN = {
  name: 'Demo Admin',
  email: 'admin@demo-institute.test',
};
const STAFF = [
  {
    name: 'Demo Coordinator',
    email: 'coordinator@demo-institute.test',
    roleCode: 'COORDINATOR',
  },
  {
    name: 'Dr. Demo Supervisor',
    email: 'supervisor@demo-institute.test',
    roleCode: 'SUPERVISOR',
    qualification: 'M.ASLP',
  },
  {
    name: 'Demo Therapist',
    email: 'therapist@demo-institute.test',
    roleCode: 'THERAPIST',
    qualification: 'B.ASLP Intern',
  },
];

const daysAgo = (days) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000);

async function ensureUser({ person, instituteId, roleId, passwordHash }) {
  const existing = await prisma.user.findUnique({
    where: { email: person.email },
    include: { role: true },
  });

  if (existing) {
    if (existing.instituteId !== instituteId) {
      throw new Error(
        `Account ${person.email} already belongs to another institute.`,
      );
    }

    if (existing.role?.id !== roleId) {
      throw new Error(
        `Account ${person.email} exists with a different role; update it manually before seeding.`,
      );
    }

    console.log(`Preserved account: ${person.email}`);
    return existing;
  }

  const created = await prisma.user.create({
    data: {
      instituteId,
      roleId,
      name: person.name,
      email: person.email,
      password: passwordHash,
      ...(person.qualification
        ? { qualification: person.qualification }
        : {}),
    },
  });

  console.log(`Created account: ${person.email}`);
  return created;
}

async function ensureCatalog(instituteId) {
  const masters = await prisma.master.findMany({
    where: { instituteId },
    select: { typeCode: true, systemValue: true },
  });

  const seen = new Set(
    masters.map((item) => `${item.typeCode}:${item.systemValue}`),
  );

  const missing = MASTER_TYPES.flatMap((type) =>
    type.systemValues
      .filter((item) => !seen.has(`${type.code}:${item.value}`))
      .map((item, index) => ({
        instituteId,
        typeCode: type.code,
        label: item.label,
        systemValue: item.value,
        isDefault: index === 0,
      })),
  );

  if (missing.length) {
    await prisma.master.createMany({
      data: missing,
      skipDuplicates: true,
    });
  }

  const existingCodes = new Set(
    (
      await prisma.reportTemplate.findMany({
        where: { instituteId, code: { not: null } },
        select: { code: true },
      })
    ).map((item) => item.code),
  );

  const templates = SYSTEM_REPORT_TEMPLATES
    .filter((item) => !existingCodes.has(item.code))
    .map((item) => ({
      instituteId,
      code: item.code,
      name: item.name,
      reportType: item.reportType,
      description: item.description,
      sections: item.sections,
      defaultSections: item.sections,
      isSystem: true,
    }));

  if (templates.length) {
    await prisma.reportTemplate.createMany({
      data: templates,
      skipDuplicates: true,
    });
  }
}

async function ensurePatient(instituteId, createdById, patient) {
  const where = {
    instituteId_patientCode: {
      instituteId,
      patientCode: patient.patientCode,
    },
  };

  return (
    (await prisma.patient.findUnique({ where })) ||
    prisma.patient.create({
      data: { instituteId, createdById, ...patient },
    })
  );
}

async function ensureCase(
  instituteId,
  coordinatorId,
  therapistId,
  supervisorId,
  patient,
  definition,
) {
  const where = {
    instituteId_caseNumber: {
      instituteId,
      caseNumber: definition.caseNumber,
    },
  };

  const existing = await prisma.case.findUnique({ where });
  if (existing) return existing;

  return prisma.case.create({
    data: {
      instituteId,
      patientId: patient.id,
      createdById: coordinatorId,
      therapistId,
      supervisorId,
      allocatedAt: daysAgo(90),
      status: 'ACTIVE',
      ...definition,
    },
  });
}

async function ensurePlan(
  instituteId,
  caseRecord,
  therapistId,
  supervisorId,
  planDefinition,
) {
  const existing = await prisma.therapyPlan.findUnique({
    where: {
      caseId_version: {
        caseId: caseRecord.id,
        version: 1,
      },
    },
  });

  if (existing) return existing;

  return prisma.therapyPlan.create({
    data: {
      instituteId,
      caseId: caseRecord.id,
      version: 1,
      createdById: therapistId,
      title: planDefinition.title,
      summary: planDefinition.summary,
      status: 'APPROVED',
      submittedAt: daysAgo(80),
      reviewedById: supervisorId,
      reviewedAt: daysAgo(79),
      supervisorRemarks: 'Approved for the current therapy cycle.',
      goals: {
        create: planDefinition.goals.map((goal, index) => ({
          goalType: index === 0 ? 'SHORT_TERM' : 'LONG_TERM',
          description: goal.description,
          targetDate: daysAgo(-90),
          order: index,
          activities: {
            create: goal.activities.map((activity, activityIndex) => ({
              ...activity,
              order: activityIndex,
            })),
          },
        })),
      },
    },
  });
}

async function ensureSessions(
  instituteId,
  caseRecord,
  plan,
  therapistId,
  count,
  label,
) {
  for (let number = 1; number <= count; number += 1) {
    const existing = await prisma.therapySession.findUnique({
      where: {
        caseId_sessionNumber: {
          caseId: caseRecord.id,
          sessionNumber: number,
        },
      },
    });

    if (existing) continue;

    const age = Math.max(5, 90 - number * 6);

    await prisma.therapySession.create({
      data: {
        instituteId,
        caseId: caseRecord.id,
        planId: plan.id,
        sessionNumber: number,
        sessionDate: daysAgo(age),
        durationMinutes: 45,
        status: 'COMPLETED',
        createdById: therapistId,
        activitiesDone: `${label}: structured practice, modelling and guided repetition.`,
        observations:
          'Engagement improved with visual cues and short practice blocks.',
        patientResponse:
          'Participated well and showed gradual improvement with prompting.',
        homeAssignment:
          'Practise the target activity for 10 minutes daily with a caregiver.',
      },
    });
  }
}

async function ensureReport(
  instituteId,
  caseRecord,
  therapistId,
  supervisorId,
) {
  const where = {
    caseId_reportNumber: {
      caseId: caseRecord.id,
      reportNumber: 1,
    },
  };

  if (await prisma.progressReport.findUnique({ where })) return;

  await prisma.progressReport.create({
    data: {
      instituteId,
      caseId: caseRecord.id,
      reportNumber: 1,
      fromSession: 1,
      toSession: 10,
      summary:
        'The patient attended regularly and made measurable gains in the current communication targets.',
      goalsProgress:
        'Improved accuracy and participation with moderate cues. Continue practice and gradually reduce prompts.',
      recommendation: 'CONTINUE',
      status: 'APPROVED',
      createdById: therapistId,
      submittedAt: daysAgo(20),
      reviewedById: supervisorId,
      reviewedAt: daysAgo(19),
      supervisorRemarks:
        'Continue the approved plan and review progress at the next reporting interval.',
      createdAt: daysAgo(21),
    },
  });
}

async function ensureWorkflowExtras(
  instituteId,
  caseRecord,
  plan,
  therapist,
  supervisor,
  admin,
) {
  const feedback = await prisma.supervisorFeedback.findFirst({
    where: {
      caseId: caseRecord.id,
      entityType: 'PLAN',
      entityId: plan.id,
    },
  });

  if (!feedback) {
    await prisma.supervisorFeedback.create({
      data: {
        instituteId,
        caseId: caseRecord.id,
        therapistId: therapist.id,
        supervisorId: supervisor.id,
        entityType: 'PLAN',
        entityId: plan.id,
        comment:
          'Clear goals and appropriate activities. Keep documenting response to cues.',
      },
    });
  }

  const rating = await prisma.clinicalRating.findUnique({
    where: {
      caseId_therapistId: {
        caseId: caseRecord.id,
        therapistId: therapist.id,
      },
    },
  });

  if (!rating) {
    await prisma.clinicalRating.create({
      data: {
        instituteId,
        caseId: caseRecord.id,
        therapistId: therapist.id,
        supervisorId: supervisor.id,
        planningScore: 5,
        sessionHandlingScore: 4,
        documentationScore: 5,
        patientRapportScore: 5,
        professionalismScore: 5,
        overallScore: 4.8,
        remarks:
          'Consistent preparation, supportive rapport and clear clinical notes.',
      },
    });
  }

  for (const user of [admin, therapist, supervisor]) {
    const title = `Demo case ready: ${caseRecord.caseNumber}`;
    const existing = await prisma.notification.findFirst({
      where: { userId: user.id, title },
    });

    if (!existing) {
      await prisma.notification.create({
        data: {
          instituteId,
          userId: user.id,
          type: 'INFO',
          title,
          message:
            'Sample clinical records are available for exploring the VaniUpchar workflow.',
          link: `/cases/${caseRecord.id}`,
        },
      });
    }
  }
}

async function main() {
  console.log('Starting VaniUpchar demo seed...');

  let admin = await prisma.user.findUnique({
    where: { email: DEMO_ADMIN.email },
    include: { institute: true, role: true },
  });

  let instituteId;

  if (admin) {
    instituteId = admin.instituteId;

    if (!instituteId || admin.institute?.email !== DEMO_INSTITUTE.email) {
      throw new Error(
        'The configured demo admin belongs to a different or incomplete institute. Resolve this account before seeding.',
      );
    }

    console.log('Reusing demo institute and preserving the admin account.');
  } else {
    const result = await registerInstitute({
      instituteName: DEMO_INSTITUTE.name,
      instituteEmail: DEMO_INSTITUTE.email,
      adminName: DEMO_ADMIN.name,
      email: DEMO_ADMIN.email,
      password: DEMO_PASSWORD,
    });

    admin = result.user;
    instituteId = admin.instituteId;

    if (!instituteId) {
      throw new Error(
        'Institute registration did not return an admin with an instituteId.',
      );
    }
  }

  const roles = await prisma.role.findMany({ where: { instituteId } });
  const roleByCode = new Map(roles.map((role) => [role.code, role]));

  for (const code of [
    'ADMIN',
    ...new Set(STAFF.map((person) => person.roleCode)),
  ]) {
    if (!roleByCode.has(code)) {
      throw new Error(
        `Required role ${code} was not found for institute ${instituteId}.`,
      );
    }
  }

  if (!admin.role) {
    admin = await prisma.user.findUnique({
      where: { email: DEMO_ADMIN.email },
      include: { role: true },
    });
  }

  if (admin.role?.code !== 'ADMIN') {
    throw new Error('The configured demo admin account must have the ADMIN role.');
  }

  await prisma.institute.updateMany({
    where: { id: instituteId, phone: null },
    data: { phone: '+91 90000 00000' },
  });

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const users = {};

  for (const person of STAFF) {
    users[person.roleCode] = await ensureUser({
      person,
      instituteId,
      roleId: roleByCode.get(person.roleCode).id,
      passwordHash,
    });
  }

  await ensureCatalog(instituteId);

  const patients = await Promise.all([
    ensurePatient(instituteId, users.COORDINATOR.id, {
      patientCode: 'PT-DEMO-001',
      name: 'Aarav Mehta',
      dateOfBirth: new Date('2018-03-14'),
      gender: 'MALE',
      phone: '9000000101',
      guardianName: 'Priya Mehta',
      guardianPhone: '9000000101',
      preferredLanguage: 'Marathi',
      city: 'Pune',
      referredBy: 'School counsellor',
      notes: 'Demo record. Caregiver is engaged in home practice.',
    }),
    ensurePatient(instituteId, users.COORDINATOR.id, {
      patientCode: 'PT-DEMO-002',
      name: 'Anaya Iyer',
      dateOfBirth: new Date('2016-09-27'),
      gender: 'FEMALE',
      phone: '9000000102',
      guardianName: 'Kavitha Iyer',
      guardianPhone: '9000000102',
      preferredLanguage: 'Tamil',
      city: 'Pune',
      referredBy: 'Paediatrician',
      notes:
        'Demo record. Benefits from visual supports and structured turn-taking.',
    }),
  ]);

  const caseDefinitions = [
    {
      caseNumber: 'CS-DEMO-2026-001',
      chiefComplaint:
        'Reduced speech intelligibility, especially for unfamiliar listeners.',
      diagnosis: 'Speech sound disorder with articulation difficulties.',
      caseType: 'ARTICULATION',
      priority: 'MEDIUM',
    },
    {
      caseNumber: 'CS-DEMO-2026-002',
      chiefComplaint:
        'Difficulty following multi-step directions and expressing ideas clearly.',
      diagnosis: 'Receptive and expressive language delay.',
      caseType: 'LANGUAGE',
      priority: 'HIGH',
    },
  ];

  const plans = [
    {
      title: 'Speech sound clarity plan',
      summary:
        'Build accurate target sound production from structured practice toward conversation.',
      goals: [
        {
          description:
            'Produce target sounds in words with at least 80% accuracy.',
          activities: [
            {
              title: 'Minimal pair practice',
              description: 'Use picture cards and immediate feedback.',
              frequency: '3x/week',
            },
          ],
        },
        {
          description:
            'Use target sounds in short phrases with reduced cues.',
          activities: [
            {
              title: 'Phrase and story practice',
              description:
                'Practise targets in familiar phrases and short narratives.',
              frequency: '2x/week',
            },
          ],
        },
      ],
    },
    {
      title: 'Comprehension and expression plan',
      summary:
        'Improve understanding of directions and expansion of spoken responses.',
      goals: [
        {
          description:
            'Follow two-step directions with no more than one repetition.',
          activities: [
            {
              title: 'Listen and do',
              description: 'Use sequencing cards and everyday routines.',
              frequency: '3x/week',
            },
          ],
        },
        {
          description:
            'Expand responses into complete descriptive sentences.',
          activities: [
            {
              title: 'Picture description',
              description:
                'Model and expand responses using who, what and where prompts.',
              frequency: '2x/week',
            },
          ],
        },
      ],
    },
  ];

  for (let index = 0; index < caseDefinitions.length; index += 1) {
    const therapist = users.THERAPIST;
    const supervisor = users.SUPERVISOR;

    const caseRecord = await ensureCase(
      instituteId,
      users.COORDINATOR.id,
      therapist.id,
      supervisor.id,
      patients[index],
      caseDefinitions[index],
    );

    const allocation = await prisma.caseAllocation.findFirst({
      where: { caseId: caseRecord.id, releasedAt: null },
    });

    if (!allocation) {
      await prisma.caseAllocation.create({
        data: {
          instituteId,
          caseId: caseRecord.id,
          therapistId: therapist.id,
          supervisorId: supervisor.id,
          allocatedById: users.COORDINATOR.id,
          allocatedAt: daysAgo(90),
          remarks: 'Initial demo case allocation.',
        },
      });
    }

    const plan = await ensurePlan(
      instituteId,
      caseRecord,
      therapist.id,
      supervisor.id,
      plans[index],
    );

    const sessionCount = index === 0 ? 12 : 6;
    await ensureSessions(
      instituteId,
      caseRecord,
      plan,
      therapist.id,
      sessionCount,
      plans[index].title,
    );

    if (index === 0) {
      await ensureReport(
        instituteId,
        caseRecord,
        therapist.id,
        supervisor.id,
      );
    }

    await ensureWorkflowExtras(
      instituteId,
      caseRecord,
      plan,
      therapist,
      supervisor,
      admin,
    );

    const completedCount = await prisma.therapySession.count({
      where: {
        caseId: caseRecord.id,
        status: 'COMPLETED',
        deletedAt: null,
      },
    });

    const latestApprovedReport = await prisma.progressReport.findFirst({
      where: { caseId: caseRecord.id, status: 'APPROVED' },
      orderBy: [{ toSession: 'desc' }, { createdAt: 'desc' }],
    });

    await prisma.case.update({
      where: { id: caseRecord.id },
      data: {
        sessionsCompleted: completedCount,
        sessionsSinceLastReport: Math.max(
          0,
          completedCount - (latestApprovedReport?.toSession || 0),
        ),
        lastReportAt: latestApprovedReport?.createdAt || null,
      },
    });
  }

  console.log('\nVaniUpchar demo seed completed.');
  console.log('Accounts:');
  console.log(`  Admin        ${DEMO_ADMIN.email}`);

  for (const person of STAFF) {
    console.log(`  ${person.roleCode.padEnd(12)} ${person.email}`);
  }

  console.log(
    'Sample data: 2 patients, 2 active cases, approved plans, therapy sessions, a reviewed report, feedback, ratings and notifications.',
  );
  console.log('Set DEMO_SEED_PASSWORD before running to use a different password.');
}

main()
  .catch((error) => {
    console.error('Demo seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
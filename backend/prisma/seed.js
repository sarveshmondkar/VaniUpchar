/**
 * VaniUpchar demo seed. Run on an empty database: `npm run seed` (or `npm run db:reset` to wipe and reseed).
 *
 * Builds one institute with four logins and patients at every stage of the clinical cycle, by calling the
 * same services the API uses, so the data follows the real workflow rules (plan approval before sessions,
 * report thresholds, snapshots, notifications, audit log).
 *
 * If the demo institute already exists it does nothing, so it is safe on every deploy (SEED_DEMO=true).
 */
import prisma from '../src/config/prisma.js';
import { registerInstitute } from '../src/modules/auth/auth.service.js';
import { createUser } from '../src/modules/users/users.service.js';
import { createPatient } from '../src/modules/patients/patient.service.js';
import { createCase, allocateCase, closeCase } from '../src/modules/cases/case.service.js';
import { createAssessment } from '../src/modules/assessments/assessment.service.js';
import { createPlan, submitPlan, reviewPlan } from '../src/modules/plans/plan.service.js';
import { createSession } from '../src/modules/sessions/session.service.js';
import { createReport, submitReport, reviewReport } from '../src/modules/reports/report.service.js';
import { createFeedback } from '../src/modules/feedback/feedback.service.js';
import { rateCase } from '../src/modules/ratings/rating.service.js';
import { createAppointment, setWorkingHours, clinicDay, clinicTime } from '../src/modules/appointments/appointment.service.js';
import { getOrCreateConversation, sendMessage } from '../src/modules/chat/chat.service.js';

const PASSWORD = process.env.DEMO_SEED_PASSWORD || 'ChangeMe123!';
const INSTITUTE = { name: 'Demo Rehabilitation Institute', email: 'contact@demo-institute.test', phone: '020-2567-0000' };
const ADMIN = { name: 'Anjali Deshpande', email: 'admin@demo-institute.test' };
const STAFF = {
  COORDINATOR: { name: 'Rahul Kulkarni', email: 'coordinator@demo-institute.test', employeeCode: 'CO-01' },
  SUPERVISOR: { name: 'Dr. Kavita Rao', email: 'supervisor@demo-institute.test', employeeCode: 'SU-01', qualification: 'M.ASLP, RCI registered' },
  THERAPIST: { name: 'Sneha Patil', email: 'therapist@demo-institute.test', employeeCode: 'TH-07', qualification: 'B.ASLP Intern' },
};

const DAY = 864e5;
// Calendar date `n` days ago in clinic time, stored like the app stores session dates (UTC midnight).
const daysAgo = (n) => new Date(`${clinicDay(new Date(Date.now() - n * DAY))}T00:00:00Z`);
const IST = '+05:30'; // clinic time zone offset (India has no daylight saving)
// Next date (at least `minDays` ahead) on `weekday` (0 = Sunday) at hh:mm clinic time.
function next(weekday, hh, mm = 0, minDays = 1) {
  for (let ahead = minDays; ; ahead++) {
    const day = clinicDay(new Date(Date.now() + ahead * DAY));
    const at = new Date(`${day}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00${IST}`);
    if (clinicTime(at).weekday === weekday) return at;
  }
}
// Accuracy (0-100) for session i of n, rising from `from` to `to` with a little noise.
const curve = (from, to, i, n) => Math.max(0, Math.min(100, Math.round(from + ((to - from) * i) / Math.max(n - 1, 1) + (i % 3 === 1 ? -4 : i % 3 === 2 ? 3 : 0))));

async function actor(userId) {
  return prisma.user.findUnique({ where: { id: userId }, include: { role: true } });
}

async function main() {
  if (await prisma.user.findUnique({ where: { email: ADMIN.email } })) {
    console.log('Demo institute already exists; nothing to do. Run `npm run db:reset` to start over.');
    return;
  }
  console.log('Seeding the VaniUpchar demo institute…');

  // ---- Institute and staff ------------------------------------------------------------------------------
  const registered = await registerInstitute(
    { instituteName: INSTITUTE.name, instituteEmail: INSTITUTE.email, institutePhone: INSTITUTE.phone, adminName: ADMIN.name, email: ADMIN.email, password: PASSWORD },
    { skipVerification: true },
  );
  const instituteId = registered.user.instituteId;
  const admin = await actor(registered.user.id);
  const roles = Object.fromEntries((await prisma.role.findMany({ where: { instituteId } })).map((r) => [r.code, r.id]));

  const staff = {};
  for (const [code, person] of Object.entries(STAFF)) {
    const created = await createUser(instituteId, admin, { ...person, password: PASSWORD, roleId: roles[code] });
    await prisma.user.update({ where: { id: created.id }, data: { mustChangePassword: false } }); // demo logins are ready to use
    staff[code] = await actor(created.id);
  }
  const { COORDINATOR: coordinator, SUPERVISOR: supervisor, THERAPIST: therapist } = staff;

  // Sneha works Mon-Fri 09:30-17:30 and Saturday mornings.
  await setWorkingHours(instituteId, coordinator, therapist.id, {
    slots: [
      ...[1, 2, 3, 4, 5].map((weekday) => ({ weekday, startMinute: 570, endMinute: 1050 })),
      { weekday: 6, startMinute: 570, endMinute: 810 },
    ],
  });

  // ---- Helpers that walk a case through the workflow ------------------------------------------------------
  async function newCase(patient, kase) {
    const p = await createPatient(instituteId, coordinator, { ...patient, confirmDuplicate: true });
    return { patient: p, case: await createCase(instituteId, coordinator, { patientId: p.id, ...kase }) };
  }
  const allocate = (caseId) =>
    allocateCase(instituteId, coordinator, caseId, { therapistId: therapist.id, supervisorId: supervisor.id, remarks: 'Allocated at intake meeting' });
  const assess = (caseId, a) => createAssessment(instituteId, therapist, caseId, { kind: 'INITIAL', tests: [], ...a });
  async function plan(caseId, goals, { approve = true, submit = true, summary } = {}) {
    const created = await createPlan(instituteId, therapist, { caseId, title: 'Therapy plan', summary, goals });
    if (submit) await submitPlan(instituteId, therapist, created.id);
    if (approve) await reviewPlan(instituteId, supervisor, created.id, { decision: 'APPROVED', remarks: 'Goals are measurable and the activities suit the age. Approved.' });
    return prisma.therapyPlan.findUnique({ where: { id: created.id }, include: { goals: { orderBy: { order: 'asc' } } } });
  }
  // `n` completed sessions ending `endDaysAgo`, about 2 a week; each goal's accuracy follows its [from, to] curve.
  async function sessions(caseId, goals, n, { endDaysAgo = 1, curves, activities, missedAt = [] }) {
    for (let i = 0; i < n; i++) {
      const offset = endDaysAgo + Math.round((n - 1 - i) * 3.5);
      const measures = goals.map((g, gi) => {
        const [from, to] = curves[gi];
        return { goalId: g.id, trials: 20, correct: Math.round((curve(from, to, i, n) * 20) / 100), cueLevel: i < n / 3 ? 'MODERATE' : i < (2 * n) / 3 ? 'MINIMAL' : 'INDEPENDENT' };
      });
      await createSession(instituteId, therapist, {
        caseId,
        sessionDate: daysAgo(offset),
        durationMinutes: 45,
        status: 'COMPLETED',
        activitiesDone: activities[i % activities.length],
        observations: i % 4 === 0 ? 'Attentive throughout; needed one break.' : undefined,
        patientResponse: i < n / 2 ? 'Responds with visual and verbal cues.' : 'Self-corrects most errors with a gentle reminder.',
        homeAssignment: i % 2 === 0 ? 'Practise the picture cards for 10 minutes daily with a parent.' : undefined,
        measures,
      });
      if (missedAt.includes(i)) {
        await createSession(instituteId, therapist, { caseId, sessionDate: daysAgo(offset - 1), status: 'MISSED', activitiesDone: 'Patient absent (fever); family informed.' });
      }
    }
  }
  async function report(caseId, { summary, recommendation, approve = true, remarks }) {
    const r = await createReport(instituteId, therapist, { caseId, summary, recommendation });
    await submitReport(instituteId, therapist, r.id);
    if (approve) await reviewReport(instituteId, supervisor, r.id, { decision: 'APPROVED', remarks });
    return r;
  }
  const book = (caseId, scheduledAt, extra = {}) => createAppointment(instituteId, coordinator, { caseId, scheduledAt, durationMinutes: 45, ...extra });

  // ---- 1. Aarav: active, articulation; one approved report and the next cycle under way ------------------
  const aarav = await newCase(
    { name: 'Aarav Mehta', dateOfBirth: new Date('2019-03-14'), gender: 'MALE', guardianName: 'Priya Mehta', guardianPhone: '9000000101', city: 'Pune', preferredLanguage: 'Marathi', referredBy: 'Paediatrician', hearingStatus: 'NORMAL', consentGivenBy: 'Priya Mehta (mother)', developmentalHistory: 'First words at 14 months; speech unclear to strangers.' },
    { chiefComplaint: 'Speech is hard for unfamiliar listeners to understand.', diagnosis: 'Speech sound disorder (articulation): /s/ and /r/.', caseType: 'ARTICULATION', priority: 'MEDIUM' },
  );
  await allocate(aarav.case.id);
  await assess(aarav.case.id, {
    assessedAt: daysAgo(60),
    caseHistory: 'Parents report unclear speech since age 3. No hearing concerns.',
    oralMotor: 'Adequate structure and movement; mild tongue-tip weakness.',
    hearingScreen: 'PASS',
    tests: [{ name: 'Articulation test (word level)', score: '/s/ 30%, /r/ 20%', interpretation: 'Below age expectation' }],
    impressions: 'Moderate speech sound disorder affecting /s/ and /r/ in all word positions.',
    recommendations: 'Therapy twice a week; home practice with parents.',
  });
  const aaravPlan = await plan(aarav.case.id, [
    { goalType: 'SHORT_TERM', description: 'Produce /s/ in words with 80% accuracy', baselinePercent: 30, targetPercent: 80, cueLevel: 'MINIMAL', measurementMethod: '20 picture-naming trials', activities: [{ title: 'Minimal pairs', frequency: '2x/week' }, { title: 'Word sorting game' }] },
    { goalType: 'LONG_TERM', description: 'Produce /r/ in syllables and short words', baselinePercent: 20, targetPercent: 70, cueLevel: 'MODERATE', activities: [{ title: 'Syllable drills with mirror' }] },
  ], { summary: 'Sound-by-sound approach starting with /s/, then /r/.' });
  const aaravActivities = ['Minimal pairs with picture cards', 'Word sorting game', 'Sentence completion with /s/ words', 'Mirror work on /r/ syllables'];
  await sessions(aarav.case.id, aaravPlan.goals, 10, { endDaysAgo: 18, curves: [[30, 70], [20, 45]], activities: aaravActivities, missedAt: [4] });
  const aaravReport = await report(aarav.case.id, { summary: 'Ten sessions completed. /s/ accuracy has more than doubled; /r/ is emerging in syllables.', recommendation: 'CONTINUE', remarks: 'Good progress. Keep the home programme going.' });
  await sessions(aarav.case.id, aaravPlan.goals, 4, { endDaysAgo: 1, curves: [[72, 84], [48, 58]], activities: aaravActivities });
  await createFeedback(instituteId, supervisor, { caseId: aarav.case.id, entityType: 'REPORT', entityId: aaravReport.id, comment: 'Clear write-up. Add one example of self-correction in the next report.' });
  await rateCase(instituteId, supervisor, { caseId: aarav.case.id, planningScore: 5, sessionHandlingScore: 4, documentationScore: 4, patientRapportScore: 5, professionalismScore: 5, remarks: 'Warm with the family and well prepared.' });
  await book(aarav.case.id, next(1, 10, 0), { repeatWeeks: 6, notes: 'Room 2' }); // weekly on Mondays
  await book(aarav.case.id, next(4, 10, 0), { repeatWeeks: 4, notes: 'Room 2' }); // and Thursdays
  await prisma.appointment.create({
    data: { instituteId, caseId: aarav.case.id, therapistId: therapist.id, createdById: coordinator.id, scheduledAt: new Date(`${clinicDay(daysAgo(5))}T10:00:00${IST}`), status: 'MISSED', notes: 'Family travelling' },
  });

  // ---- 2. Anaya: active, language; report waiting for the supervisor (overdue) -------------------------------
  const anaya = await newCase(
    { name: 'Anaya Iyer', dateOfBirth: new Date('2021-11-02'), gender: 'FEMALE', guardianName: 'Kavitha Iyer', guardianPhone: '9000000102', city: 'Pune', preferredLanguage: 'Tamil', referredBy: 'Anganwadi worker', hearingStatus: 'NORMAL', consentGivenBy: 'Kavitha Iyer (mother)' },
    { chiefComplaint: 'Uses single words only at 4 years.', diagnosis: 'Expressive language delay.', caseType: 'LANGUAGE', priority: 'HIGH' },
  );
  await allocate(anaya.case.id);
  await assess(anaya.case.id, {
    assessedAt: daysAgo(45),
    hearingScreen: 'PASS',
    tests: [{ name: 'REEL-3', score: 'Receptive 88, Expressive 70', interpretation: 'Expressive delay; receptive within normal limits' }],
    impressions: 'Moderate expressive language delay with good comprehension.',
    recommendations: 'Language therapy twice a week; parent coaching.',
  });
  const anayaPlan = await plan(anaya.case.id, [
    { description: 'Use two-word phrases during play', baselinePercent: 15, targetPercent: 70, cueLevel: 'MODERATE', activities: [{ title: 'Play routines with modelling', frequency: '2x/week' }] },
    { description: 'Follow two-step directions', baselinePercent: 50, targetPercent: 90, activities: [{ title: 'Simon says with picture prompts' }] },
  ]);
  await sessions(anaya.case.id, anayaPlan.goals, 10, { endDaysAgo: 5, curves: [[15, 55], [50, 85]], activities: ['Play routine: kitchen set', 'Picture book with expansions', 'Directions game with toys'] });
  const anayaReport = await report(anaya.case.id, { summary: 'Anaya now combines two words in familiar routines and follows most two-step directions.', recommendation: 'CONTINUE', approve: false });
  await prisma.progressReport.update({ where: { id: anayaReport.id }, data: { submittedAt: daysAgo(4) } }); // waiting 4 days: overdue
  await book(anaya.case.id, next(3, 15, 0), { repeatWeeks: 4 });

  // ---- 3. Kabir: active, fluency; precautions on file; a progress report is due -----------------------------
  const kabir = await newCase(
    { name: 'Kabir Shah', dateOfBirth: new Date('2017-06-21'), gender: 'MALE', guardianName: 'Neha Shah', guardianPhone: '9000000103', city: 'Pimpri', preferredLanguage: 'Hindi', hearingStatus: 'NORMAL', precautions: 'Seizure disorder (on medication): avoid flashing lights and screens with rapid flicker.', medicalHistory: 'Epilepsy diagnosed at 5, controlled with medication.', consentGivenBy: 'Neha Shah (mother)' },
    { chiefComplaint: 'Repetitions and blocks when speaking in class.', diagnosis: 'Developmental stuttering, moderate.', caseType: 'FLUENCY', priority: 'MEDIUM' },
  );
  await allocate(kabir.case.id);
  await assess(kabir.case.id, {
    assessedAt: daysAgo(50),
    tests: [{ name: 'Stuttering severity rating', score: '%SS 9', interpretation: 'Moderate' }],
    impressions: 'Moderate developmental stuttering with secondary eye blinking.',
  });
  const kabirPlan = await plan(kabir.case.id, [
    { description: 'Use easy onset in structured sentences', baselinePercent: 25, targetPercent: 80, activities: [{ title: 'Easy onset practice', frequency: '2x/week' }] },
  ]);
  await sessions(kabir.case.id, kabirPlan.goals, 10, { endDaysAgo: 2, curves: [[25, 72]], activities: ['Easy onset with word lists', 'Reading aloud with pacing', 'Role play: answering in class'] });
  await book(kabir.case.id, next(2, 11, 30), { repeatWeeks: 3 });
  await book(kabir.case.id, next(5, 11, 30), { repeatWeeks: 3 });

  // ---- 4. Ira: allocated; plan submitted and waiting for review ----------------------------------------------
  const ira = await newCase(
    { name: 'Ira Menon', dateOfBirth: new Date('2023-01-09'), gender: 'FEMALE', guardianName: 'Arun Menon', guardianPhone: '9000000104', city: 'Pune', preferredLanguage: 'Malayalam', referredBy: 'ENT clinic', hearingStatus: 'HEARING_AID', medicalHistory: 'Bilateral moderate hearing loss; aided since 18 months.', consentGivenBy: 'Arun Menon (father)' },
    { chiefComplaint: 'Few words at nearly 3 years; uses gestures.', caseType: 'HEARING', priority: 'HIGH' },
  );
  await allocate(ira.case.id);
  await assess(ira.case.id, { assessedAt: daysAgo(3), hearingScreen: 'REFER', impressions: 'Language delay secondary to hearing loss; aided responses good.', recommendations: 'Auditory-verbal therapy; audiology review every 3 months.' });
  const iraPlan = await plan(ira.case.id, [{ description: 'Respond to her name with hearing aids on', baselinePercent: 40, targetPercent: 90, activities: [{ title: 'Auditory detection games' }] }], { approve: false });
  await prisma.therapyPlan.update({ where: { id: iraPlan.id }, data: { submittedAt: daysAgo(1) } });
  await book(ira.case.id, next(4, 12, 0));

  // ---- 5. Vihaan: allocated; assessment done, plan still a draft ---------------------------------------------
  const vihaan = await newCase(
    { name: 'Vihaan Rao', dateOfBirth: new Date('2020-08-30'), gender: 'MALE', guardianName: 'Sunita Rao', guardianPhone: '9000000105', city: 'Pune', hearingStatus: 'NORMAL', medicalHistory: 'Cleft palate repaired at 11 months.', consentGivenBy: 'Sunita Rao (mother)' },
    { chiefComplaint: 'Nasal-sounding speech.', diagnosis: 'Hypernasality after cleft palate repair.', caseType: 'VOICE', priority: 'MEDIUM' },
  );
  await allocate(vihaan.case.id);
  await assess(vihaan.case.id, { assessedAt: daysAgo(2), oralMotor: 'Repaired palate; mild velopharyngeal insufficiency suspected.', impressions: 'Mild-moderate hypernasality; refer for nasendoscopy.' });
  await plan(vihaan.case.id, [{ description: 'Reduce nasal emission on pressure consonants', activities: [{ title: 'Oral airflow games' }] }], { submit: false, approve: false });

  // ---- 6 & 7. Saanvi and Arjun: registered, waiting for allocation -------------------------------------------
  await newCase(
    { name: 'Saanvi Joshi', dateOfBirth: new Date('2018-12-05'), gender: 'FEMALE', guardianName: 'Manoj Joshi', guardianPhone: '9000000106', city: 'Pune', preferredLanguage: 'Marathi', consentGivenBy: 'Manoj Joshi (father)' },
    { chiefComplaint: 'Lisp noticed by teacher.', caseType: 'ARTICULATION', priority: 'LOW' },
  );
  await newCase(
    { name: 'Arjun Pillai', dateOfBirth: new Date('2016-04-18'), gender: 'MALE', guardianName: 'Lakshmi Pillai', guardianPhone: '9000000107', city: 'Hadapsar' },
    { chiefComplaint: 'Reading and spelling difficulties; speech sometimes hesitant.', caseType: 'OTHER', priority: 'MEDIUM' },
  );

  // ---- 8. Ramesh: adult aphasia; improved and discharged ---------------------------------------------------
  const ramesh = await newCase(
    { name: 'Ramesh Nair', dateOfBirth: new Date('1964-02-11'), gender: 'MALE', phone: '9000000108', guardianName: 'Lata Nair', guardianPhone: '9000000109', city: 'Pune', preferredLanguage: 'English', medicalHistory: 'Left MCA stroke, 4 months ago. Hypertension.', precautions: 'Monitor fatigue; keep sessions to 40 minutes.', hearingStatus: 'NORMAL', consentGivenBy: 'Ramesh Nair (self)' },
    { chiefComplaint: 'Word-finding difficulty after a stroke.', diagnosis: 'Mild anomic aphasia.', caseType: 'APHASIA', priority: 'HIGH' },
  );
  await allocate(ramesh.case.id);
  await assess(ramesh.case.id, { assessedAt: daysAgo(90), tests: [{ name: 'Western Aphasia Battery (bedside)', score: 'AQ 78', interpretation: 'Mild anomic aphasia' }], impressions: 'Mild anomic aphasia; comprehension intact.' });
  const rameshPlan = await plan(ramesh.case.id, [{ description: 'Name everyday objects within 5 seconds', baselinePercent: 45, targetPercent: 85, activities: [{ title: 'Semantic feature analysis' }] }]);
  await sessions(ramesh.case.id, rameshPlan.goals, 10, { endDaysAgo: 25, curves: [[45, 88]], activities: ['Semantic feature analysis', 'Naming with phonemic cues', 'Conversation practice'] });
  await report(ramesh.case.id, { summary: 'Naming accuracy is now within functional limits; Ramesh is back to managing daily conversation.', recommendation: 'DISCHARGE', remarks: 'Agree with discharge.' });
  await rateCase(instituteId, supervisor, { caseId: ramesh.case.id, planningScore: 4, sessionHandlingScore: 5, documentationScore: 5, patientRapportScore: 5, professionalismScore: 4 });
  await closeCase(instituteId, coordinator, ramesh.case.id, {
    status: 'IMPROVED',
    reason: 'Therapy goals met.',
    dischargeSummary: 'Presenting needs and outcomes:\nWord-finding difficulty after a stroke; naming accuracy improved from 45% to 88%.\n\nGoals achieved:\n1. Name everyday objects within 5 seconds\n\nHome program and follow-up:\nDaily reading aloud and word games; review in 3 months if difficulty returns.',
  });

  // ---- 9. Diya: discontinued after a few sessions ------------------------------------------------------------
  const diya = await newCase(
    { name: 'Diya Kapoor', dateOfBirth: new Date('2020-02-27'), gender: 'FEMALE', guardianName: 'Rohit Kapoor', guardianPhone: '9000000110', city: 'Pune', hearingStatus: 'NOT_TESTED', consentGivenBy: 'Rohit Kapoor (father)' },
    { chiefComplaint: 'Hoarse voice for 6 months.', caseType: 'VOICE', priority: 'LOW' },
  );
  await allocate(diya.case.id);
  const diyaPlan = await plan(diya.case.id, [{ description: 'Use a gentle voice during play', baselinePercent: 30, targetPercent: 75, activities: [{ title: 'Vocal hygiene games' }] }]);
  await sessions(diya.case.id, diyaPlan.goals, 3, { endDaysAgo: 30, curves: [[30, 40]], activities: ['Vocal hygiene games', 'Quiet voice practice'] });
  await closeCase(instituteId, coordinator, diya.case.id, { status: 'DISCONTINUED', reason: 'Family relocated to Bengaluru; referred to a clinic there.' });

  // ---- Chat ------------------------------------------------------------------------------------------------
  const chat = async (from, to, lines) => {
    const conv = await getOrCreateConversation(instituteId, from, to.id);
    for (const [who, body] of lines) await sendMessage(instituteId, who === 'from' ? from : to, conv.id, { body });
  };
  await chat(therapist, supervisor, [
    ['from', "Good morning ma'am, I have submitted Anaya's first progress report."],
    ['to', "Thanks Sneha, I'll review it today. How is Kabir managing with easy onset?"],
    ['from', 'Much better in structured sentences. Still blocks when he is rushed in class.'],
    ['to', 'Good. Try a short role play of answering the teacher next session.'],
  ]);
  await chat(coordinator, therapist, [
    ['from', "Ira Menon's father asked to move Thursday's visit to the afternoon if possible."],
    ['to', "Afternoon works. I'm free after 2 pm on Thursday."],
  ]);

  const [patients, cases, sessionCount, appointments] = await Promise.all([
    prisma.patient.count({ where: { instituteId } }),
    prisma.case.count({ where: { instituteId } }),
    prisma.therapySession.count({ where: { instituteId } }),
    prisma.appointment.count({ where: { instituteId } }),
  ]);
  console.log(`Done: ${patients} patients, ${cases} cases, ${sessionCount} sessions, ${appointments} appointments.`);
  console.log(`Logins: ${ADMIN.email}, ${Object.values(STAFF).map((s) => s.email).join(', ')}; password ${process.env.DEMO_SEED_PASSWORD ? 'from DEMO_SEED_PASSWORD' : PASSWORD}`);
}

main()
  .catch((err) => {
    console.error('Demo seed failed:', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

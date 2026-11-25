import { describe, it, expect, beforeAll } from "vitest";
import prisma from "../src/config/prisma.js";
import { sendDueReminders } from "../src/modules/appointments/appointment.service.js";
import { createInstitute, expectOk } from "./helpers.js";

const HOUR = 36e5;
const at = (hoursFromNow) => new Date(Date.now() + hoursFromNow * HOUR).toISOString();

describe("appointments", () => {
  let t, caseId, planId, first, second;

  beforeAll(async () => {
    t = await createInstitute("appointments");
    const patient = await expectOk(await t.coordinator.agent.post("/api/patients").send({ name: "Appt Patient" }), "patient");
    caseId = (await expectOk(await t.coordinator.agent.post("/api/cases").send({ patientId: patient.id, chiefComplaint: "Fluency" }), "case")).id;
    await expectOk(
      await t.coordinator.agent.post(`/api/cases/${caseId}/allocate`).send({ therapistId: t.therapist.id, supervisorId: t.supervisor.id }),
      "allocate",
    );
    planId = (await expectOk(
      await t.therapist.agent.post("/api/plans").send({ caseId, goals: [{ description: "Fluent sentences", activities: [{ title: "Easy onset" }] }] }),
      "plan",
    )).id;
    await expectOk(await t.therapist.agent.post(`/api/plans/${planId}/submit`), "submit plan");
  });

  it("supervisor's review queue lists submissions oldest first and flags overdue ones", async () => {
    let queue = await expectOk(await t.supervisor.agent.get("/api/dashboard/review-queue"), "queue");
    expect(queue.items).toEqual([expect.objectContaining({ type: "PLAN", id: planId, overdue: false, waitingDays: 0 })]);

    await prisma.therapyPlan.update({ where: { id: planId }, data: { submittedAt: new Date(Date.now() - 5 * 24 * HOUR) } });
    queue = await expectOk(await t.supervisor.agent.get("/api/dashboard/review-queue"), "queue");
    expect(queue.items[0]).toMatchObject({ waitingDays: 5, overdue: true });
    expect(queue.slaDays).toBe(3);

    expect((await t.therapist.agent.get("/api/dashboard/review-queue")).status).toBe(403);

    await expectOk(await t.supervisor.agent.post(`/api/plans/${planId}/review`).send({ decision: "APPROVED" }), "approve");
    queue = await expectOk(await t.supervisor.agent.get("/api/dashboard/review-queue"), "queue");
    expect(queue.items).toEqual([]);
  });

  it("coordinator books visits; the therapist is notified and can't be double-booked", async () => {
    expect((await t.coordinator.agent.post("/api/appointments").send({ caseId, scheduledAt: at(-1) })).status).toBe(400);
    expect((await t.supervisor.agent.post("/api/appointments").send({ caseId, scheduledAt: at(48) })).status).toBe(403);

    first = await expectOk(await t.coordinator.agent.post("/api/appointments").send({ caseId, scheduledAt: at(48), durationMinutes: 45 }), "book");
    expect(first).toMatchObject({ status: "SCHEDULED", therapistId: t.therapist.id });

    // 30 minutes later overlaps the 45-minute visit; 60 minutes later does not.
    expect((await t.therapist.agent.post("/api/appointments").send({ caseId, scheduledAt: at(48.5) })).status).toBe(409);
    second = await expectOk(await t.therapist.agent.post("/api/appointments").send({ caseId, scheduledAt: at(49) }), "book second");

    const notes = await expectOk(await t.therapist.agent.get("/api/notifications"), "notifications");
    expect(notes.filter((n) => n.type === "APPOINTMENT_SCHEDULED")).toHaveLength(1); // not for the one they booked themselves

    const list = await expectOk(await t.supervisor.agent.get(`/api/appointments?from=${at(0)}&to=${at(72)}`), "list");
    expect(list.map((a) => a.id)).toEqual([first.id, second.id]);
  });

  it("reschedules, cancels, and only marks a no-show after the start time", async () => {
    // Rescheduling onto the other visit is refused; elsewhere is fine.
    expect((await t.therapist.agent.patch(`/api/appointments/${second.id}`).send({ scheduledAt: at(48.25) })).status).toBe(409);
    await expectOk(await t.therapist.agent.patch(`/api/appointments/${second.id}`).send({ scheduledAt: at(72) }), "reschedule");

    expect((await t.therapist.agent.post(`/api/appointments/${second.id}/cancel`).send({})).status).toBe(400); // reason required
    const cancelled = await expectOk(await t.therapist.agent.post(`/api/appointments/${second.id}/cancel`).send({ reason: "Family travel" }), "cancel");
    expect(cancelled).toMatchObject({ status: "CANCELLED", cancelReason: "Family travel" });
    expect((await t.therapist.agent.post(`/api/appointments/${second.id}/cancel`).send({ reason: "Again" })).status).toBe(409);

    expect((await t.therapist.agent.post(`/api/appointments/${first.id}/missed`)).status).toBe(409); // still in the future
  });

  it("logging a session for an appointment closes it with the same outcome, once", async () => {
    const past = await prisma.appointment.create({
      data: { instituteId: first.instituteId, caseId, therapistId: t.therapist.id, scheduledAt: new Date(Date.now() - 2 * HOUR), createdById: t.therapist.id },
    });
    const session = await expectOk(
      await t.therapist.agent.post("/api/sessions").send({ caseId, appointmentId: past.id, sessionDate: new Date().toISOString().slice(0, 10), activitiesDone: "Easy onset" }),
      "log session",
    );
    expect(await prisma.appointment.findUnique({ where: { id: past.id } })).toMatchObject({ status: "COMPLETED", sessionId: session.id });

    const again = await t.therapist.agent.post("/api/sessions").send({ caseId, appointmentId: past.id, sessionDate: new Date().toISOString().slice(0, 10), activitiesDone: "Twice" });
    expect(again.status).toBe(409);
  });

  it("sends each reminder once, for visits within 24 hours", async () => {
    const soon = await expectOk(await t.therapist.agent.post("/api/appointments").send({ caseId, scheduledAt: at(3) }), "book soon");
    const countReminders = async () =>
      (await expectOk(await t.therapist.agent.get("/api/notifications?pageSize=50"), "notes")).filter((n) => n.type === "APPOINTMENT_REMINDER").length;

    await sendDueReminders();
    expect(await countReminders()).toBe(1); // the 48-hour visit is not due yet
    expect((await prisma.appointment.findUnique({ where: { id: soon.id } })).reminderSentAt).not.toBeNull();

    await sendDueReminders();
    expect(await countReminders()).toBe(1);
  });
});

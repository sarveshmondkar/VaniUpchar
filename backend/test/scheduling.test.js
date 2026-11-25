import { describe, it, expect, beforeAll } from "vitest";
import prisma from "../src/config/prisma.js";
import { clinicTime } from "../src/modules/appointments/appointment.service.js";
import { createInstitute, expectOk } from "./helpers.js";

const IST_OFFSET = 330 * 60000; // Asia/Kolkata is UTC+5:30 all year
const WEEK = 7 * 864e5;

// The next date (at least 2 days ahead) that falls on `weekday` in clinic time, at hh:mm clinic time.
function nextClinic(weekday, hh, mm = 0) {
  const ist = new Date(Date.now() + IST_OFFSET);
  for (let ahead = 2; ; ahead++) {
    const d = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + ahead, hh, mm) - IST_OFFSET);
    if (clinicTime(d).weekday === weekday) return d;
  }
}

describe("clinicTime", () => {
  it("reads weekday and minutes in clinic time", () => {
    expect(clinicTime("2026-12-01T04:30:00Z")).toEqual({ weekday: 2, minute: 600 }); // Tue 10:00 IST
    expect(clinicTime("2026-12-01T20:00:00Z")).toEqual({ weekday: 3, minute: 90 }); // already Wed 01:30 IST
  });
});

describe("weekly bookings and working hours", () => {
  let t, caseId;
  const MON_TO_FRI_9_TO_5 = [1, 2, 3, 4, 5].map((weekday) => ({ weekday, startMinute: 540, endMinute: 1020 }));

  beforeAll(async () => {
    t = await createInstitute("scheduling");
    const patient = await expectOk(await t.coordinator.agent.post("/api/patients").send({ name: "Series Patient" }), "patient");
    caseId = (await expectOk(await t.coordinator.agent.post("/api/cases").send({ patientId: patient.id, chiefComplaint: "Voice" }), "case")).id;
    await expectOk(
      await t.coordinator.agent.post(`/api/cases/${caseId}/allocate`).send({ therapistId: t.therapist.id, supervisorId: t.supervisor.id }),
      "allocate",
    );
  });

  it("lets therapists set their own hours and coordinators set anyone's; supervisors can't", async () => {
    const own = await expectOk(await t.therapist.agent.put(`/api/appointments/working-hours/${t.therapist.id}`).send({ slots: MON_TO_FRI_9_TO_5 }), "own hours");
    expect(own).toHaveLength(5);

    expect((await t.supervisor.agent.put(`/api/appointments/working-hours/${t.therapist.id}`).send({ slots: [] })).status).toBe(403);
    expect((await t.therapist.agent.put(`/api/appointments/working-hours/${t.supervisor.id}`).send({ slots: [] })).status).toBe(403);

    const overlapping = [{ weekday: 1, startMinute: 540, endMinute: 720 }, { weekday: 1, startMinute: 700, endMinute: 800 }];
    expect((await t.coordinator.agent.put(`/api/appointments/working-hours/${t.therapist.id}`).send({ slots: overlapping })).status).toBe(400);
    expect((await t.coordinator.agent.put(`/api/appointments/working-hours/${t.therapist.id}`).send({ slots: [{ weekday: 1, startMinute: 600, endMinute: 600 }] })).status).toBe(400);

    await expectOk(await t.coordinator.agent.put(`/api/appointments/working-hours/${t.therapist.id}`).send({ slots: MON_TO_FRI_9_TO_5 }), "coordinator sets hours");
    const read = await expectOk(await t.supervisor.agent.get(`/api/appointments/working-hours?userId=${t.therapist.id}`), "read hours");
    expect(read.map((h) => h.weekday)).toEqual([1, 2, 3, 4, 5]);
  });

  it("only books inside working hours", async () => {
    const cases = [
      [nextClinic(1, 8, 30), "before opening"],
      [nextClinic(1, 16, 30), "runs past 17:00"],
      [nextClinic(6, 10), "Saturday"],
    ];
    for (const [when, why] of cases) {
      const res = await t.coordinator.agent.post("/api/appointments").send({ caseId, scheduledAt: when.toISOString(), durationMinutes: 45 });
      expect(res.status, why).toBe(409);
      expect(res.body.message, why).toContain("working hours");
    }
  });

  it("books a weekly series all-or-nothing", async () => {
    const monday10 = nextClinic(1, 10);
    const first = await expectOk(
      await t.coordinator.agent.post("/api/appointments").send({ caseId, scheduledAt: monday10.toISOString(), repeatWeeks: 4 }),
      "weekly series",
    );
    expect(first.seriesCount).toBe(4);
    const series = await prisma.appointment.findMany({ where: { seriesId: first.seriesId }, orderBy: { scheduledAt: "asc" } });
    expect(series.map((a) => a.scheduledAt.getTime() - monday10.getTime())).toEqual([0, 1, 2, 3].map((i) => i * WEEK));

    // 10:30 weekly clashes with every 10:00 visit: refused, with the clashing dates listed, and nothing booked.
    const before = await prisma.appointment.count({ where: { caseId } });
    const clash = await t.coordinator.agent.post("/api/appointments").send({ caseId, scheduledAt: new Date(monday10.getTime() + 30 * 60000).toISOString(), repeatWeeks: 3 });
    expect(clash.status).toBe(409);
    expect(clash.body.details).toHaveLength(3);
    expect(clash.body.details[0].problem).toContain("already has an appointment");
    expect(await prisma.appointment.count({ where: { caseId } })).toBe(before);
  });

  it("cancels one visit or the rest of a series", async () => {
    const series = await prisma.appointment.findMany({ where: { caseId, seriesId: { not: null } }, orderBy: { scheduledAt: "asc" } });

    const one = await expectOk(await t.therapist.agent.post(`/api/appointments/${series[0].id}/cancel`).send({ reason: "Public holiday" }), "cancel one");
    expect(one.cancelledCount).toBe(1);

    const rest = await expectOk(
      await t.therapist.agent.post(`/api/appointments/${series[1].id}/cancel`).send({ reason: "Patient moved", series: true }),
      "cancel rest",
    );
    expect(rest.cancelledCount).toBe(3);
    const statuses = (await prisma.appointment.findMany({ where: { seriesId: series[0].seriesId }, orderBy: { scheduledAt: "asc" } })).map((a) => a.status);
    expect(statuses).toEqual(["CANCELLED", "CANCELLED", "CANCELLED", "CANCELLED"]);
  });

  it("an empty list removes the working-hours restriction", async () => {
    await expectOk(await t.therapist.agent.put(`/api/appointments/working-hours/${t.therapist.id}`).send({ slots: [] }), "clear hours");
    await expectOk(await t.coordinator.agent.post("/api/appointments").send({ caseId, scheduledAt: nextClinic(6, 10).toISOString() }), "Saturday now allowed");
  });
});

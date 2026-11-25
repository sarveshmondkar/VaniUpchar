import { describe, it, expect, beforeAll } from "vitest";
import { createInstitute, expectOk } from "./helpers.js";

// Institute A's users must never read or change institute B's data, whatever ID they send.
const BLOCKED = [400, 403, 404];

describe("tenant isolation", () => {
  let a, b; // institutes
  const B = {}; // ids of institute B's records

  beforeAll(async () => {
    a = await createInstitute("tenant-a");
    b = await createInstitute("tenant-b");

    // Institute B: a case through approval, sessions and a report, plus chat, masters and templates.
    B.patient = (await expectOk(await b.coordinator.agent.post("/api/patients").send({ name: "B Patient" }), "B patient")).id;
    B.case = (await expectOk(await b.coordinator.agent.post("/api/cases").send({ patientId: B.patient, chiefComplaint: "B complaint" }), "B case")).id;
    await expectOk(
      await b.coordinator.agent.post(`/api/cases/${B.case}/allocate`).send({ therapistId: b.therapist.id, supervisorId: b.supervisor.id }),
      "B allocate",
    );
    B.plan = (await expectOk(
      await b.therapist.agent.post("/api/plans").send({ caseId: B.case, goals: [{ description: "B goal", activities: [{ title: "B activity" }] }] }),
      "B plan",
    )).id;
    await expectOk(await b.therapist.agent.post(`/api/plans/${B.plan}/submit`), "B submit");
    await expectOk(await b.supervisor.agent.post(`/api/plans/${B.plan}/review`).send({ decision: "APPROVED" }), "B approve");
    for (let day = 1; day <= 10; day++) {
      const s = await expectOk(
        await b.therapist.agent.post("/api/sessions").send({ caseId: B.case, sessionDate: `2026-03-${String(day).padStart(2, "0")}`, activitiesDone: "B drills" }),
        "B session",
      );
      B.session ??= s.id;
    }
    B.report = (await expectOk(await b.therapist.agent.post("/api/reports").send({ caseId: B.case, summary: "B report summary text" }), "B report")).id;

    B.conversation = (await expectOk(await b.therapist.agent.post("/api/chat/conversations").send({ userId: b.supervisor.id }), "B chat")).id;
    const upload = await expectOk(
      await b.therapist.agent.post("/api/chat/uploads?fileName=note.txt").set("Content-Type", "application/octet-stream").send(Buffer.from("B secret")),
      "B upload",
    );
    B.attachment = upload.id;
    B.message = (await expectOk(
      await b.therapist.agent.post(`/api/chat/conversations/${B.conversation}/messages`).send({ body: "B message", attachmentIds: [B.attachment] }),
      "B message",
    )).id;

    B.appointment = (await expectOk(
      await b.coordinator.agent.post("/api/appointments").send({ caseId: B.case, scheduledAt: new Date(Date.now() + 864e5).toISOString() }),
      "B appointment",
    )).id;
    B.notification = (await expectOk(await b.therapist.agent.get("/api/notifications"), "B notifications"))[0].id;
    B.role = b.roleId("THERAPIST");
    B.template = (await expectOk(await b.admin.get("/api/report-templates"), "B templates")).items[0].id;
    const types = await expectOk(await b.admin.get("/api/masters/types"), "B master types");
    B.masterType = (types[0].code ?? types[0].typeCode);
    B.master = (await expectOk(await b.admin.get(`/api/masters/values/${B.masterType}`), "B masters")).values[0].id;
  });

  it("A's admin cannot read B's records by ID", async () => {
    const urls = [
      `/api/patients/${B.patient}`,
      `/api/cases/${B.case}`,
      `/api/cases/${B.case}/allocations`,
      `/api/cases/${B.case}/timeline`,
      `/api/cases/${B.case}/progress`,
      `/api/plans/${B.plan}`,
      `/api/sessions/${B.session}`,
      `/api/reports/${B.report}`,
      `/api/users/${b.therapist.id}`,
      `/api/roles/${B.role}`,
      `/api/report-templates/${B.template}`,
      `/api/chat/conversations/${B.conversation}`,
      `/api/chat/conversations/${B.conversation}/messages`,
      `/api/chat/attachments/${B.attachment}/download`,
    ];
    for (const url of urls) {
      const res = await a.admin.get(url);
      expect(BLOCKED, `GET ${url} returned ${res.status}`).toContain(res.status);
    }
  });

  it("A's admin cannot change or delete B's records", async () => {
    const attempts = [
      ["patch", `/api/patients/${B.patient}`, { name: "Hacked" }],
      ["delete", `/api/patients/${B.patient}`],
      ["patch", `/api/cases/${B.case}`, { chiefComplaint: "Hacked" }],
      ["post", `/api/cases/${B.case}/allocate`, { therapistId: a.therapist.id, supervisorId: a.supervisor.id }],
      ["post", `/api/cases/${B.case}/close`, { status: "DISCONTINUED", reason: "Hacked" }],
      ["delete", `/api/cases/${B.case}`],
      ["post", `/api/plans/${B.plan}/review`, { decision: "CHANGES_REQUESTED", remarks: "Hacked" }],
      ["patch", `/api/sessions/${B.session}`, { observations: "Hacked" }],
      ["patch", `/api/reports/${B.report}`, { summary: "Hacked report summary" }],
      ["post", `/api/reports/${B.report}/submit`],
      ["patch", `/api/users/${b.therapist.id}`, { name: "Hacked" }],
      ["delete", `/api/users/${b.therapist.id}`],
      ["patch", `/api/roles/${B.role}`, { name: "Hacked" }],
      ["delete", `/api/roles/${B.role}`],
      ["patch", `/api/report-templates/${B.template}`, { name: "Hacked" }],
      ["post", `/api/report-templates/${B.template}/render`, { caseId: B.case }],
      ["delete", `/api/report-templates/${B.template}`],
      ["patch", `/api/masters/values/${B.master}`, { label: "Hacked" }],
      ["delete", `/api/masters/values/${B.master}`],
      ["post", `/api/chat/conversations/${B.conversation}/messages`, { body: "Hacked" }],
      ["post", `/api/chat/conversations/${B.conversation}/read`],
      ["delete", `/api/chat/messages/${B.message}`],
      ["patch", `/api/appointments/${B.appointment}`, { notes: "Hacked" }],
      ["post", `/api/appointments/${B.appointment}/cancel`, { reason: "Hacked" }],
      ["post", `/api/appointments/${B.appointment}/missed`],
      ["put", `/api/appointments/working-hours/${b.therapist.id}`, { slots: [] }],
    ];
    for (const [method, url, body] of attempts) {
      const res = await a.admin[method](url).send(body);
      expect(BLOCKED, `${method.toUpperCase()} ${url} returned ${res.status}`).toContain(res.status);
    }

    // B's data is unchanged.
    expect((await expectOk(await b.admin.get(`/api/patients/${B.patient}`), "B patient")).name).toBe("B Patient");
    const bCase = await expectOk(await b.admin.get(`/api/cases/${B.case}`), "B case");
    expect(bCase.chiefComplaint).toBe("B complaint");
    expect(bCase.status).toBe("ACTIVE");
    expect(bCase.therapistId).toBe(b.therapist.id);
    expect((await expectOk(await b.admin.get(`/api/users/${b.therapist.id}`), "B user")).name).toBe("Test THERAPIST");
  });

  it("A cannot link its own records to B's patients, cases, users or roles", async () => {
    const aPatient = (await expectOk(await a.coordinator.agent.post("/api/patients").send({ name: "A Patient" }), "A patient")).id;
    const aCase = (await expectOk(await a.coordinator.agent.post("/api/cases").send({ patientId: aPatient, chiefComplaint: "A complaint" }), "A case")).id;

    const attempts = [
      ["/api/cases", { patientId: B.patient, chiefComplaint: "Cross-tenant case" }],
      [`/api/cases/${aCase}/allocate`, { therapistId: b.therapist.id, supervisorId: a.supervisor.id }],
      [`/api/cases/${aCase}/allocate`, { therapistId: a.therapist.id, supervisorId: b.supervisor.id }],
      ["/api/plans", { caseId: B.case, goals: [{ description: "Cross goal", activities: [{ title: "x activity" }] }] }],
      ["/api/sessions", { caseId: B.case, sessionDate: "2026-03-20", activitiesDone: "Cross session" }],
      ["/api/reports", { caseId: B.case, summary: "Cross-tenant report" }],
      ["/api/feedback", { caseId: B.case, comment: "Cross feedback" }],
      ["/api/ratings", { caseId: B.case, planningScore: 5, sessionHandlingScore: 5, documentationScore: 5, patientRapportScore: 5, professionalismScore: 5 }],
      ["/api/chat/conversations", { userId: b.therapist.id }],
      ["/api/appointments", { caseId: B.case, scheduledAt: new Date(Date.now() + 2 * 864e5).toISOString() }],
      ["/api/users", { name: "Cross User", email: `cross.${Date.now()}@example.test`, password: "Test-password-123", roleId: B.role }],
    ];
    for (const [url, body] of attempts) {
      const res = await a.admin.post(url).send(body);
      expect(BLOCKED, `POST ${url} returned ${res.status}`).toContain(res.status);
    }

    const res = await a.admin.patch(`/api/users/${a.therapist.id}`).send({ roleId: B.role });
    expect(BLOCKED, `PATCH user roleId returned ${res.status}`).toContain(res.status);

    // Marking B's notification as read from A has no effect on B.
    await a.admin.patch(`/api/notifications/${B.notification}/read`);
    const bNotes = await expectOk(await b.therapist.agent.get("/api/notifications"), "B notifications");
    expect(bNotes.find((n) => n.id === B.notification).isRead).toBe(false);
  });

  it("A's lists never include B's records", async () => {
    const bIds = new Set(Object.values(B).concat([b.therapist.id, b.supervisor.id, b.coordinator.id]));
    const lists = [
      "/api/patients?pageSize=100",
      "/api/cases?pageSize=100",
      "/api/plans?pageSize=100",
      "/api/sessions?pageSize=100",
      "/api/reports?pageSize=100",
      "/api/users?pageSize=100",
      "/api/roles",
      "/api/report-templates",
      "/api/feedback?pageSize=100",
      "/api/ratings?pageSize=100",
      "/api/notifications",
      "/api/audit-logs?pageSize=100",
      "/api/chat/users",
      "/api/chat/conversations",
      `/api/masters/values/${B.masterType}`,
      "/api/appointments",
      "/api/dashboard/review-queue",
    ];
    for (const url of lists) {
      const data = await expectOk(await a.admin.get(url), `GET ${url}`);
      const leaked = JSON.stringify(data).match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g)?.filter((id) => bIds.has(id));
      expect(leaked ?? [], `GET ${url} leaked B ids`).toEqual([]);
    }

    const dashboard = JSON.stringify(await expectOk(await a.admin.get("/api/dashboard"), "dashboard"));
    for (const id of bIds) expect(dashboard).not.toContain(id);
  });
});

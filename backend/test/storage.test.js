import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { S3Client } from "@aws-sdk/client-s3";
import { env } from "../src/config/env.js";
import { createInstitute, expectOk } from "./helpers.js";

const upload = (agent, name, bytes) =>
  agent.post(`/api/chat/uploads?fileName=${name}`).set("Content-Type", "application/octet-stream").send(Buffer.from(bytes));

describe("chat uploads", () => {
  let t;
  beforeAll(async () => {
    t = await createInstitute("storage");
  });

  it("on disk: the uploader downloads the file, others get 404", async () => {
    const file = await expectOk(await upload(t.therapist.agent, "notes.txt", "hello disk"), "upload");
    const res = await t.therapist.agent.get(`/api/chat/attachments/${file.id}/download`).buffer(true);
    expect(res.status).toBe(200);
    expect(res.headers["content-disposition"]).toContain('attachment; filename="notes.txt"');
    expect(res.text ?? res.body.toString()).toBe("hello disk");
    expect((await t.supervisor.agent.get(`/api/chat/attachments/${file.id}/download`)).status).toBe(404);
  });

  describe("in a bucket", () => {
    const saved = { ...env.storage.s3 };
    let send;
    beforeAll(() => {
      Object.assign(env.storage.s3, {
        bucket: "vani-test",
        region: "auto",
        endpoint: "https://account.r2.cloudflarestorage.com",
        accessKeyId: "test-key",
        secretAccessKey: "test-secret",
      });
      send = vi.spyOn(S3Client.prototype, "send").mockResolvedValue({}); // no network in tests
    });
    afterAll(() => {
      Object.assign(env.storage.s3, saved);
      send.mockRestore();
    });

    it("stores the upload in the bucket and redirects downloads to a short-lived signed link", async () => {
      const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
      const file = await expectOk(await upload(t.therapist.agent, "scan.png", png), "upload");

      const put = send.mock.calls[0][0].input;
      expect(put).toMatchObject({ Bucket: "vani-test", ContentType: "image/png" });
      expect(put.Key).toMatch(/\.png$/);

      const res = await t.therapist.agent.get(`/api/chat/attachments/${file.id}/download`).redirects(0);
      expect(res.status).toBe(302);
      const link = new URL(res.headers.location);
      expect(link.host).toBe("vani-test.account.r2.cloudflarestorage.com");
      expect(link.pathname).toBe(`/${put.Key}`);
      expect(link.searchParams.get("X-Amz-Expires")).toBe("300");
      expect(link.searchParams.get("response-content-disposition")).toContain('inline; filename="scan.png"');
      expect(link.searchParams.get("X-Amz-Signature")).toBeTruthy();

      // Access is still checked before any link is handed out.
      expect((await t.supervisor.agent.get(`/api/chat/attachments/${file.id}/download`).redirects(0)).status).toBe(404);
    });
  });
});

// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

const sent = vi.hoisted(() => []);
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({
  db: { collection: () => ({ where: () => ({ get: async () => ({ size: 2, docs: [{ id: "a1" }, { id: "a2" }] }) }) }) },
}));
vi.mock("../../../src/backend/functions/src/shared/registrationOps.js", () => ({ createNotification: async (n) => { sent.push(n); } }));

const { notifyInquiry } = await import("../../../src/backend/functions/src/triggers/inquiries.js");

describe("notifyInquiry", () => {
  it("tells every admin, once per inquiry, without copying the message", async () => {
    expect(await notifyInquiry("q1", { name: "Ana Cruz", interest: "membership", message: "private text" })).toBe(2);
    expect(sent.map((n) => n.id)).toEqual(["inquiry_q1_a1", "inquiry_q1_a2"]);
    expect(sent[0]).toMatchObject({ userId: "a1", type: "membership_inquiry", link: "/admin/site-content?tab=inquiries", message: "Ana Cruz asked about membership. Reply by email, then set Follow-up." });
    expect(JSON.stringify(sent)).not.toContain("private text");
  });
});

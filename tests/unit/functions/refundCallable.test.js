// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: { role: "admin", displayName: "Treasurer", groups: [] },
  registration: { name: "Ana", climbId: "c1", climbTitle: "Mt. X", payments: [{ amount: 100, status: "verified" }], refunds: [] },
  climb: { type: "open", title: "Mt. X" },
  updates: [],
  audits: [],
}));

vi.mock("firebase-functions/v2/https", () => ({
  onCall: (handler) => handler,
  HttpsError: class HttpsError extends Error {
    constructor(code, message) { super(message); this.code = code; }
  },
}));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "server-time" },
  Timestamp: { now: () => "timestamp" },
}));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({
  db: {
    doc: (path) => ({ path }),
    collection: () => ({ doc: () => ({ path: "auditLog/a1" }) }),
    runTransaction: async (operation) => operation({
      get: async ({ path }) => {
        const docs = {
          "users/admin-1": state.user,
          "registrations/r1": state.registration,
          "climbs/c1": state.climb,
        };
        const data = docs[path];
        return { exists: data !== undefined, data: () => data };
      },
      update: (ref, value) => state.updates.push([ref.path, value]),
      set: (ref, value) => state.audits.push([ref.path, value]),
    }),
  },
}));

const { recordRegistrationRefund } = await import("../../../src/backend/functions/src/callables/refunds.js");
const request = (amount = 60) => ({
  auth: { uid: "admin-1", token: { email: "treasurer@example.test" } },
  data: { registrationId: "r1", requestId: "refund-1", amount, note: "GCash reference" },
});

describe("recordRegistrationRefund callable", () => {
  beforeEach(() => {
    state.user = { role: "admin", displayName: "Treasurer", groups: [] };
    state.registration = { name: "Ana", climbId: "c1", climbTitle: "Mt. X", payments: [{ amount: 100, status: "verified" }], refunds: [] };
    state.climb = { type: "open", title: "Mt. X" };
    state.updates = [];
    state.audits = [];
  });

  it("writes the refund and audit entry in the same transaction", async () => {
    await expect(recordRegistrationRefund(request())).resolves.toEqual({ success: true });
    expect(state.updates).toHaveLength(1);
    expect(state.updates[0][0]).toBe("registrations/r1");
    expect(state.updates[0][1].refunds[0]).toMatchObject({
      amount: 60,
      note: "GCash reference",
      recordedBy: "treasurer@example.test",
      refundedAt: "timestamp",
    });
    expect(state.audits).toHaveLength(1);
    expect(state.audits[0][1]).toMatchObject({ action: "refund recorded", targetId: "r1" });
  });

  it("acknowledges a lost response without a second refund or audit even when the balance is exhausted", async () => {
    await recordRegistrationRefund(request(100));
    Object.assign(state.registration, state.updates[0][1]);
    await expect(recordRegistrationRefund(request(100))).resolves.toEqual({ success: true });
    await expect(recordRegistrationRefund(request(50))).rejects.toMatchObject({ code: "already-exists" });
    expect(state.updates).toHaveLength(1);
    expect(state.audits).toHaveLength(1);
  });

  it("requires a valid operation ID", async () => {
    const input = request();
    delete input.data.requestId;
    await expect(recordRegistrationRefund(input)).rejects.toMatchObject({ code: "invalid-argument" });
    expect(state.updates).toHaveLength(0);
  });

  it("rechecks the latest registration and refuses an excessive refund", async () => {
    state.registration.refunds = [{ amount: 80 }];
    await expect(recordRegistrationRefund(request(30))).rejects.toMatchObject({ code: "failed-precondition" });
    expect(state.updates).toHaveLength(0);
    expect(state.audits).toHaveLength(0);
  });

  it("limits TCom refunds to training climbs", async () => {
    state.user = { role: "member", displayName: "TCom", groups: ["tcom"] };
    await expect(recordRegistrationRefund(request())).rejects.toMatchObject({ code: "permission-denied" });
    expect(state.updates).toHaveLength(0);
  });

  it("allows TCom to record a refund on a training climb", async () => {
    state.user = { role: "member", displayName: "TCom", groups: ["tcom"] };
    state.climb.type = "training";
    await expect(recordRegistrationRefund(request())).resolves.toEqual({ success: true });
    expect(state.updates).toHaveLength(1);
  });

  it("requires a signed-in caller", async () => {
    await expect(recordRegistrationRefund({ data: request().data })).rejects.toMatchObject({ code: "unauthenticated" });
    expect(state.updates).toHaveLength(0);
  });
});

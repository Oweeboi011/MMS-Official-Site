// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ role: "admin", updates: [], revoked: [], audit: [], pages: [] }));

vi.mock("firebase-functions/v2/https", () => ({
  onCall: (handler) => handler,
  HttpsError: class HttpsError extends Error { constructor(code, message) { super(message); this.code = code; } },
}));
vi.mock("firebase-functions/logger", () => ({ warn: () => undefined, info: () => undefined, error: () => undefined }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "server-time" } }));
vi.mock("../../../src/backend/functions/src/callables/users.js", () => ({
  requireAdmin: async (uid) => {
    if (!uid) throw Object.assign(new Error("You must be signed in."), { code: "unauthenticated" });
    if (state.role !== "admin") throw Object.assign(new Error("Only admins can do this."), { code: "permission-denied" });
  },
}));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({
  db: { collection: () => ({ add: async (entry) => { state.audit.push(entry); } }) },
  adminAuth: {
    listUsers: async (_max, token) => state.pages[token ? Number(token) : 0],
    updateUser: async (uid, change) => { state.updates.push([uid, change]); },
    revokeRefreshTokens: async (uid) => { state.revoked.push(uid); },
  },
}));

const { listSignInInfo, setAccountDisabled } = await import("../../../src/backend/functions/src/callables/accountStatus.js");
const { signInSummary } = await import("../../../src/backend/functions/src/shared/signInInfo.js");

beforeEach(() => { state.role = "admin"; state.updates = []; state.revoked = []; state.audit = []; });

describe("sign-in info", () => {
  it("summarises without tokens: last sign-in, methods, verified, disabled", () => {
    const user = { uid: "u1", emailVerified: true, disabled: false, passwordHash: "secret", metadata: { lastSignInTime: "Sun, 20 Dec 2026 01:00:00 GMT" }, providerData: [{ providerId: "google.com" }, { providerId: "password" }] };
    expect(signInSummary(user)).toEqual({ uid: "u1", lastSignIn: Date.parse("2026-12-20T01:00:00Z"), methods: ["Google", "Email and password"], verified: true, disabled: false });
    expect(signInSummary({ uid: "u2", metadata: {}, providerData: [] })).toEqual({ uid: "u2", lastSignIn: 0, methods: [], verified: false, disabled: false });
  });

  it("lists every page for admins only", async () => {
    state.pages = [{ users: [{ uid: "a", metadata: {}, providerData: [] }], pageToken: "1" }, { users: [{ uid: "b", metadata: {}, providerData: [] }] }];
    expect((await listSignInInfo({ auth: { uid: "admin" } })).accounts.map((a) => a.uid)).toEqual(["a", "b"]);
    state.role = "member";
    await expect(listSignInInfo({ auth: { uid: "m" } })).rejects.toMatchObject({ code: "permission-denied" });
  });
});

describe("disable an account", () => {
  it("disables, signs them out everywhere and logs it", async () => {
    await setAccountDisabled({ auth: { uid: "admin" }, data: { uid: "u1", disabled: true } });
    expect(state.updates).toEqual([["u1", { disabled: true }]]);
    expect(state.revoked).toEqual(["u1"]);
    expect(state.audit).toEqual([expect.objectContaining({ action: "account disabled", targetId: "u1", actorUid: "admin" })]);
  });

  it("enables without revoking; refuses your own account and bad input", async () => {
    await setAccountDisabled({ auth: { uid: "admin" }, data: { uid: "u1", disabled: false } });
    expect(state.revoked).toEqual([]);
    await expect(setAccountDisabled({ auth: { uid: "admin" }, data: { uid: "admin", disabled: true } })).rejects.toMatchObject({ code: "failed-precondition" });
    await expect(setAccountDisabled({ auth: { uid: "admin" }, data: { uid: "a/b", disabled: true } })).rejects.toMatchObject({ code: "invalid-argument" });
  });
});

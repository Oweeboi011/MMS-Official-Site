// @vitest-environment node
import { expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({ docs: [], reads: 0 }));
vi.mock("firebase-functions/v2/https", () => ({
  onCall: (fn) => fn,
  HttpsError: class HttpsError extends Error { constructor(code, message) { super(message); this.code = code; } },
}));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({
  db: { collection: () => ({ orderBy: () => ({ select: () => ({ limit: (n) => ({ get: async () => { fake.reads++; return { docs: fake.docs.slice(0, n).map((d) => ({ get: (k) => d[k] })) }; } }) }) }) }) },
}));
import { listMyGear } from "../../../src/backend/functions/src/callables/myGear.js";

it("requires a signed-in caller", async () => {
  await expect(listMyGear({})).rejects.toMatchObject({ code: "unauthenticated" });
});

it("returns only the caller's rows, without other holders or officers' notes", async () => {
  fake.docs = [
    { name: "Tent", holders: [{ uid: "u1", name: "Ana", qty: "2", due: "2027-01-10", note: "private" }, { uid: "u2", name: "Ben", qty: "1" }] },
    { name: "Rope", holders: [{ uid: "u1", name: "Ana", qty: "1" }, null, { uid: "u1", qty: "x" }] },
    { name: "Radio" },
  ];
  expect(await listMyGear({ auth: { uid: "u1" }, data: { uid: "u2" } })).toEqual({ gear: [{ gear: "Tent", qty: 2, due: "2027-01-10" }, { gear: "Rope", qty: 1, due: "" }] });
});

it("reads the gear list at most once in five minutes", async () => {
  vi.useFakeTimers({ now: Date.now() + 10 * 60_000 });
  fake.reads = 0;
  await listMyGear({ auth: { uid: "u1" } });
  await listMyGear({ auth: { uid: "u2" } });
  expect(fake.reads).toBe(1);
  vi.advanceTimersByTime(5 * 60_000);
  await listMyGear({ auth: { uid: "u1" } });
  expect(fake.reads).toBe(2);
  vi.useRealTimers();
});

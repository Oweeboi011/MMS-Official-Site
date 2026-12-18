// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({ registrations: [], climbs: [], pages: 0 }));
vi.mock("firebase-functions/v2/https", () => ({
  onCall: (fn) => fn,
  HttpsError: class HttpsError extends Error {
    constructor(code, message) { super(message); this.code = code; }
  },
}));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({
  db: {
    collection: (name) => {
      if (name === "registrations") return {
        where: (_field, _op, uid) => ({ select: () => ({ limit: (n) => ({ get: async () => ({
          docs: fake.registrations.filter((data) => data.userId === uid).slice(0, n).map((data) => ({ data: () => data })),
        }) }) }) }),
      };
      return {
        where: () => ({ limit: () => ({ get: async () => ({ empty: !fake.climbs.some((data) => typeof data.startDate === "string") }) }) }),
        orderBy: () => ({
          limit: (n) => {
            const page = (offset) => ({
              get: async () => { fake.pages++; return { docs: fake.climbs.slice(offset, offset + n).map((data) => ({ id: data.id, data: () => data })) }; },
              startAfter: (cursor) => page(fake.climbs.findIndex((data) => data.id === cursor.id) + 1),
            });
            return page(0);
          },
        }),
      };
    },
  },
}));

import { getProfileClimbs } from "../../../src/backend/functions/src/callables/profileClimbs.js";

describe("recent profile climbs", () => {
  beforeEach(() => { fake.registrations = []; fake.climbs = []; fake.pages = 0; });

  it("requires a signed-in caller", async () => {
    await expect(getProfileClimbs({ data: { uid: "u1" } })).rejects.toMatchObject({ code: "unauthenticated" });
  });

  it("returns only completed public joined or account-linked led climbs, newest first", async () => {
    fake.registrations = [
      { userId: "u1", climbId: "joined", status: "confirmed" }, { userId: "u1", climbId: "both", status: "confirmed" },
      { userId: "u1", climbId: "no-show", status: "confirmed", noShow: true }, { userId: "u1", climbId: "pending", status: "pending" },
      { userId: "u1", climbId: "private", status: "confirmed" }, { userId: "u1", climbId: "future", status: "confirmed" },
      { userId: "u2", climbId: "other", status: "confirmed" },
    ];
    fake.climbs = [
      { id: "future", title: "Future", startDate: "2099-01-01", status: "open" },
      { id: "private", title: "Draft", startDate: "2020-05-01", status: "draft" },
      { id: "no-show", title: "No-show", startDate: "2020-04-01", status: "closed" },
      { id: "both", title: "Both", startDate: "2020-03-01", status: "completed", officers: [{ uid: "u1", role: "Leader" }] },
      { id: "joined", title: "Joined", startDate: "2020-02-01", status: "completed" },
      { id: "led", title: "Led", startDate: "2020-01-01", status: "completed", officers: [{ uid: "u1", role: "Sweeper" }] },
      { id: "other", title: "Other", startDate: "2019-01-01", status: "completed", officers: [{ uid: "u2", role: "Leader" }] },
    ];
    const result = await getProfileClimbs({ auth: { uid: "viewer" }, data: { uid: "u1" } });
    expect(result.climbs.map((c) => [c.id, c.joined, c.roles])).toEqual([
      ["both", true, ["Leader"]], ["joined", true, []], ["led", false, ["Sweeper"]],
    ]);
  });

  it("finds the newest ten across string and timestamp pages without returning private fields", async () => {
    const timestamp = (day) => ({ toDate: () => new Date(`2020-01-${String(day).padStart(2, "0")}T00:00:00Z`) });
    fake.climbs = Array.from({ length: 100 }, (_, i) => ({
      id: `string-${i}`, startDate: "2019-01-01", status: "completed", officers: [{ uid: "u1", role: "Leader" }],
    }));
    fake.climbs.push(...Array.from({ length: 12 }, (_, i) => ({
      id: `timestamp-${i}`, title: `Climb ${i}`, startDate: timestamp(31 - i), status: "completed",
      officers: [{ uid: "u1", role: "Leader" }], fees: [{ amount: 500 }], internalNote: "private",
    })));
    const { climbs } = await getProfileClimbs({ auth: { uid: "viewer" }, data: { uid: "u1" } });
    expect(climbs.map((climb) => climb.id)).toEqual(Array.from({ length: 10 }, (_, i) => `timestamp-${i}`));
    expect(climbs[0]).not.toHaveProperty("fees");
    expect(climbs[0]).not.toHaveProperty("internalNote");
  });

  it("includes newer legacy string dates after a timestamp page", async () => {
    const timestamp = (day) => ({ toDate: () => new Date(`2020-01-${String(day).padStart(2, "0")}T00:00:00Z`) });
    fake.climbs = Array.from({ length: 100 }, (_, i) => ({
      id: `timestamp-${i}`, startDate: timestamp(31 - Math.floor(i / 4)), status: "completed", officers: [{ uid: "u1", role: "Leader" }],
    }));
    fake.climbs.push({ id: "newer-string", startDate: "2021-01-01", status: "completed", officers: [{ uid: "u1", role: "Leader" }] });
    const { climbs } = await getProfileClimbs({ auth: { uid: "viewer" }, data: { uid: "u1" } });
    expect(climbs[0].id).toBe("newer-string");
    expect(climbs).toHaveLength(10);
  });

  it("stops after the first page when all dates are timestamps and the newest ten are known", async () => {
    fake.climbs = Array.from({ length: 200 }, (_, i) => ({
      id: `climb-${i}`, startDate: { toDate: () => new Date(Date.UTC(2020, 0, 31 - Math.floor(i / 10))) },
      status: "completed", officers: [{ uid: "u1", role: "Leader" }],
    }));
    const { climbs } = await getProfileClimbs({ auth: { uid: "viewer" }, data: { uid: "u1" } });
    expect(climbs).toHaveLength(10);
    expect(fake.pages).toBe(1);
  });

  it("reports when registration history exceeds the read limit", async () => {
    fake.registrations = Array.from({ length: 501 }, (_, i) => ({ userId: "u1", climbId: String(i), status: "confirmed" }));
    await expect(getProfileClimbs({ auth: { uid: "viewer" }, data: { uid: "u1" } })).rejects.toMatchObject({ code: "resource-exhausted" });
  });
});

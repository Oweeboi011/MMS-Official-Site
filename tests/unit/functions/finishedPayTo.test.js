// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ climbs: {}, priv: {} }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { delete: () => "DELETE" } }));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({
  db: {
    collection: () => ({
      select: () => ({
        get: async () => {
          const docs = Object.entries(state.climbs).map(([id, c]) => ({ id, ref: { id }, data: () => c }));
          return { size: docs.length, docs };
        },
      }),
    }),
    doc: (path) => ({ path }),
    runTransaction: async (action) => action({
      get: async (ref) => ({ data: () => (ref.path ? state.priv[ref.path]?.data : state.climbs[ref.id]) }),
      set: (ref, data, options) => { state.priv[ref.path] = { data, options }; },
      update: (ref, fields) => { for (const [k, v] of Object.entries(fields)) { if (v === "DELETE") delete state.climbs[ref.id][k]; } },
    }),
  },
}));

const { finishedPayTo, hideFinishedPayTo } = await import("../../../src/backend/functions/src/scheduled/finishedPayTo.js");
const own = { gcashName: "Treasurer", gcashNumber: " 0917 000 0000 ", gcashQrUrl: "https://x/qr.png" };

describe("hideFinishedPayTo", () => {
  beforeEach(() => {
    state.priv = {};
    state.climbs = {
      done: { title: "Done", status: "completed", ...own },
      qrOnly: { status: "completed", gcashQrUrl: "https://x/only.png" },
      off: { status: "open", cancellationStatus: "cancelled", ...own },
      open: { status: "open", ...own },
      postponed: { status: "open", cancellationStatus: "postponed", ...own },
      blank: { status: "completed", gcashNumber: "" },
    };
  });

  it("moves completed and cancelled climbs' GCash to the private record and leaves the rest", async () => {
    expect(await hideFinishedPayTo()).toBe(3);
    expect(state.climbs.done).toEqual({ title: "Done", status: "completed" });
    expect(state.priv["climbPrivate/done"]).toEqual({
      data: { payTo: { gcashName: "Treasurer", gcashNumber: "0917 000 0000", gcashQrUrl: "https://x/qr.png" } },
      options: { mergeFields: ["payTo"] },
    });
    expect(Object.keys(state.priv).sort()).toEqual(["climbPrivate/done", "climbPrivate/off", "climbPrivate/qrOnly"]);
    expect(state.climbs.open).toMatchObject(own);
  });

  it("keeps the saved name and QR when only the number is corrected later", async () => {
    await hideFinishedPayTo();
    state.climbs.done.gcashNumber = "0918 111 1111";
    await hideFinishedPayTo();
    expect(state.priv["climbPrivate/done"].data.payTo).toEqual({ gcashName: "Treasurer", gcashNumber: "0918 111 1111", gcashQrUrl: "https://x/qr.png" });
  });

  it("does nothing on the next run, so a saved number is never blanked", async () => {
    await hideFinishedPayTo();
    state.priv = {};
    expect(await hideFinishedPayTo()).toBe(0);
    expect(state.priv).toEqual({});
    expect(finishedPayTo(undefined)).toBeNull();
  });
});

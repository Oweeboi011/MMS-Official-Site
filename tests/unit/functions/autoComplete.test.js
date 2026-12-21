// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ climbs: {}, updates: [], audits: [] }));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({
  db: {
    collection: (name) => ({
      where: () => ({
        get: async () => {
          const docs = Object.entries(state.climbs).filter(([, c]) => ["open", "closed"].includes(c.status))
            .map(([id, c]) => ({ id, ref: { id }, data: () => c }));
          return { size: docs.length, docs };
        },
      }),
      doc: () => ({ path: `${name}/new` }),
    }),
    runTransaction: async (action) => action({
      get: async (ref) => ({ data: () => state.climbs[ref.id] }),
      update: (ref, fields) => { state.updates.push({ id: ref.id, ...fields }); Object.assign(state.climbs[ref.id], fields); },
      set: (_ref, row) => state.audits.push(row),
    }),
  },
}));

const { autoCompletePastClimbs, isDueToComplete } = await import("../../../src/backend/functions/src/scheduled/autoComplete.js");
const at = (iso) => ({ toDate: () => new Date(iso) });
const NOW = Date.parse("2026-12-21T01:00:00Z"); // 09:00 Manila

describe("autoCompletePastClimbs", () => {
  beforeEach(() => {
    state.updates = []; state.audits = [];
    state.climbs = {
      past: { title: "Mt. Pulag", status: "open", endDate: at("2026-11-19T00:00:00+08:00") },
      closedPast: { title: "Bakun", status: "closed", startDate: at("2026-11-27T00:00:00+08:00") },
      today: { title: "Today", status: "open", endDate: at("2026-12-21T06:00:00+08:00") },
      yesterday: { title: "Yesterday", status: "open", endDate: at("2026-12-20T23:00:00+08:00") },
      postponed: { title: "Moved", status: "open", cancellationStatus: "postponed", endDate: at("2026-11-01T00:00:00+08:00") },
      cancelled: { title: "Off", status: "open", cancellationStatus: "cancelled", endDate: at("2026-11-01T00:00:00+08:00") },
      draft: { title: "Draft", status: "draft", endDate: at("2026-11-01T00:00:00+08:00") },
      noDate: { title: "TBA", status: "open" },
    };
  });

  it("completes open and closed climbs from the Manila day after their last day, with an audit row", async () => {
    expect(await autoCompletePastClimbs(NOW)).toBe(3);
    expect(state.updates.map((u) => u.id).sort()).toEqual(["closedPast", "past", "yesterday"]);
    expect(state.climbs.past.status).toBe("completed");
    expect(state.audits.map((a) => a.targetLabel).sort()).toEqual(["Bakun", "Mt. Pulag", "Yesterday"]);
    expect(state.audits[0]).toMatchObject({ actorUid: "system", action: "climb auto-completed", targetType: "climb" });
  });

  it("leaves today's, postponed, cancelled, draft and undated climbs alone", () => {
    for (const id of ["today", "postponed", "cancelled", "draft", "noDate"]) expect(isDueToComplete(state.climbs[id], NOW)).toBe(false);
  });
});

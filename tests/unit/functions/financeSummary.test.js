// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("firebase-functions/v2/scheduler", () => ({ onSchedule: (_opts, fn) => fn }));
vi.mock("firebase-functions/v2/https", () => ({ onCall: (fn) => fn, HttpsError: class extends Error {} }));
vi.mock("../../../src/backend/functions/src/callables/users.js", () => ({ requireAdmin: async () => { throw new Error("Only admins can do this."); } }));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({ db: {} }));
const { computeFinance, refreshFinanceNow, summarizeFinance } = await import("../../../src/backend/functions/src/scheduled/financeSummary.js");

const climb = { title: "Pulag", officers: [{ role: "Senior Team Leader", name: "Ben" }, { role: "Team Leader", name: "Cara" }], startDate: { toDate: () => new Date("2026-12-05T00:00:00Z") }, fees: [{ label: "Fee", amount: 1000 }] };

describe("training sessions (ADR 0020)", () => {
  it("adds up session fees trainees picked and expenses per session; nothing for climbs", () => {
    const batch = { title: "BMCM 2027", type: "training", fees: [{ label: "Course", amount: "3500" }, { label: "Rope kit", amount: "300", optional: true, session: "Session 3" }] };
    const reg = (status, rope) => ({ climbId: "b1", status, feeBreakdown: [{ label: "Course", amount: "3500", selected: true }, { label: "Rope kit", amount: "300", selected: rope }] });
    const { climbs } = summarizeFinance(new Map([["b1", batch], ["c1", { title: "Apo", type: "major" }]]),
      [reg("confirmed", true), reg("pending", true), reg("confirmed", false), reg("cancelled", true), { climbId: "c1", status: "confirmed" }],
      new Map([["b1", [{ label: "Venue", amount: 1500 }, { label: "Ropes", amount: 800, session: "Session 3" }]]]));
    const b = climbs.find((c) => c.climbId === "b1");
    expect(b.training).toBe(true);
    expect(b.sessions).toEqual([{ session: "Session 3", fees: 600, expenses: 800 }, { session: "Whole course", fees: 0, expenses: 1500 }]);
    expect(climbs.find((c) => c.climbId === "c1")).toMatchObject({ training: false });
    expect(climbs.find((c) => c.climbId === "c1").sessions).toBeUndefined();
  });

  it("uses the current payable fee amounts for session totals", () => {
    const batch = { type: "training", fees: [
      { label: "Rope", amount: "400", optional: true, session: "Session 1" },
      { label: "Materials", amount: "100", session: "Session 1" },
      { label: "Guest", amount: "200", isGuestFee: true, optional: true, session: "Session 1" },
    ] };
    const regs = [
      { climbId: "b1", status: "confirmed", memberType: "member", feeBreakdown: [{ label: "Rope", amount: "100", selected: true }, { label: "Guest", amount: "50", selected: true }] },
      { climbId: "b1", status: "confirmed", memberType: "joiner", feeBreakdown: [{ label: "Guest", amount: "50", selected: false }] },
    ];
    const { climbs } = summarizeFinance(new Map([["b1", batch]]), regs, new Map());
    expect(climbs[0].expected).toBe(800);
    expect(climbs[0].sessions).toEqual([{ session: "Session 1", fees: 800, expenses: 0 }]);
  });

  it("counts a shared session fee once across its participants", () => {
    const batch = { type: "training", fees: [{ label: "Porter", amount: "1000", shareable: true, session: "Session 1" }] };
    const regs = ["a", "b", "c"].map((id) => ({ id, climbId: "b1", status: "confirmed" }));
    const privates = new Map([["b1", { serviceGroups: { Porter: [{ ids: ["a", "b", "c"] }] } }]]);
    const { climbs } = summarizeFinance(new Map([["b1", batch]]), regs, new Map(), privates);
    expect(climbs[0].expected).toBe(1000);
    expect(climbs[0].sessions).toEqual([{ session: "Session 1", fees: 1000, expenses: 0 }]);
  });
});

describe("summarizeFinance", () => {
  it("keeps Training session charges and sharing after prices move out of public climbs", async () => {
    const doc = (id, value) => ({ id, data: () => value });
    const rows = {
      climbs: [doc("b1", { type: "training" }), doc("b2", { fees: [{ label: "Guide", amount: "100" }] })],
      registrations: [doc("a", { climbId: "b1", status: "confirmed" }), doc("b", { climbId: "b1", status: "confirmed" })],
      climbExpenses: [], merch: [], merchOrders: [], merchCosts: [], climbCloseouts: [], eventExpenses: [],
    };
    const reads = [];
    const privateData = {
      "trainingClimbFees/b1": { fees: [{ label: "Porter", amount: "600", shareable: true, session: "Session 1" }] },
      "climbPrivate/b1": { serviceGroups: { Porter: [{ ids: ["a", "b"] }] } },
    };
    const firestore = {
      collection: (name) => ({ get: async () => ({ docs: rows[name] }) }),
      doc: (path) => ({ get: async () => {
        reads.push(path);
        return { id: "b1", exists: path in privateData, data: () => privateData[path] };
      } }),
    };
    const result = await computeFinance(firestore);
    expect(reads).toEqual(["trainingClimbFees/b1", "climbPrivate/b1"]);
    expect(result.climbs[0]).toMatchObject({ expected: 600, sessions: [{ session: "Session 1", fees: 600, expenses: 0 }] });
  });

  it("adds costs of events that aren't climbs, deleted events included, to the totals", async () => {
    const saved = { toDate: () => new Date("2026-12-31T23:00:00Z") }; // already Jan 1 in Manila
    const rows = { climbExpenses: [["c1", { items: [{ amount: 100 }] }]], eventExpenses: [["gone", { items: [{ amount: 50 }], updatedAt: saved }], ["e1", { items: [{ amount: 700, budget: 500 }], updatedAt: saved }], ["empty", { items: [] }]] };
    const firestore = {
      collection: (name) => ({ get: async () => ({ docs: (rows[name] ?? []).map(([id, value]) => ({ id, data: () => value })) }) }),
      doc: (path) => ({ get: async () => ({ id: path.split("/")[1], exists: path === "contentEntries/e1", data: () => ({ title: "Tree planting", status: "published", data: { date: "2026-12-09" }, submittedByName: "Ana" }) }) }),
    };
    const { events, totals } = await computeFinance(firestore);
    expect(events).toEqual([
      { entryId: "gone", title: "Deleted event", date: "2027-01-01", live: false, expenses: 50, budget: 0 },
      { entryId: "e1", title: "Tree planting", date: "2026-12-09", live: true, expenses: 700, budget: 500 },
    ]);
    expect(totals).toMatchObject({ expenses: 850, net: -850 });
  });

  it.each([[{ status: "published", data: { removed: "1" } }], [{ status: "draft", data: {} }]])("marks an event without a public page (%#)", async (entry) => {
    const { summarizeEvents } = await import("../../../src/backend/functions/src/scheduled/financeSummary.js");
    expect(summarizeEvents(new Map([["e1", { items: [{ amount: 5 }] }]]), new Map([["e1", { title: "Outing", ...entry }]]))[0]).toMatchObject({ title: "Outing", live: false });
  });

  it("totals money per climb with no personal data", () => {
    const regs = [
      { climbId: "c1", status: "confirmed", name: "Ana", email: "a@x.com", payments: [{ amount: 1000, status: "verified" }] },
      { climbId: "c1", status: "pending", donation: { cashPledge: 250 }, payments: [{ amount: 400, status: "submitted" }, { amount: 99, status: "rejected" }] },
      { climbId: "c1", status: "cancelled", payments: [{ amount: 1000, status: "verified" }], refunds: [{ amount: 800 }] },
    ];
    const { climbs, totals } = summarizeFinance(new Map([["c1", climb]]), regs, new Map([["c1", [{ label: "Van", amount: 300, budget: 250 }, { label: "Permit", amount: 0, budget: 100 }]], ["c9", [{ amount: 50 }]]]),
      new Map(), new Map([["c1", { status: "submitted", review: { status: "approved", handoverConfirmedAt: "t" } }]]));
    expect(climbs[0]).toEqual({ climbId: "c1", title: "Pulag", date: "2026-12-05", cancelled: false, teamLeader: "Cara", training: false, people: 2, expected: 2000, verified: 2000,
      inReview: 400, refunds: 800, expenses: 300, budget: 350, donations: 250, donationsCollected: 0, mmsIncome: 0, sponsored: 0, outstanding: 1000, net: 900, handover: "handed over" });
    expect(climbs[1]).toMatchObject({ climbId: "c9", title: "Unknown climb", teamLeader: "", expenses: 50, net: -50, handover: "no report" });
    const senior = summarizeFinance(new Map([["c2", { officers: [{ role: "Senior Team Leader", name: "Ben" }] }]]), [{ climbId: "c2", status: "confirmed" }], new Map());
    expect(senior.climbs[0].teamLeader).toBe("Ben"); // no Team Leader: the Senior Team Leader
    expect(totals).toMatchObject({ verified: 2000, expenses: 350, net: 850 });
    expect(JSON.stringify(climbs)).not.toMatch(/Ana|a@x\.com/);
  });

  it("leaves donation money paid with fees out of Net: the paid share only (owner 2026-12-21)", () => {
    const drive = { title: "Pulag", fees: [{ label: "Climb fee", amount: "750" }], donationDrive: { enabled: true, beneficiary: "School" } };
    const pledge = { cashPledge: 250, payWithFees: true };
    const regs = [
      { climbId: "d1", status: "confirmed", donation: pledge, payments: [{ amount: 1000, status: "verified" }] },
      { climbId: "d1", status: "confirmed", donation: pledge, payments: [{ amount: 500, status: "verified" }] },
    ];
    const { climbs } = summarizeFinance(new Map([["d1", drive]]), regs, new Map());
    expect(climbs[0]).toMatchObject({ verified: 1500, donationsCollected: 375, net: 1125 }); // 250 + half of 250
  });

  it("is empty with no data", () => {
    expect(summarizeFinance(new Map(), [], new Map())).toEqual({ climbs: [], totals: { expected: 0, verified: 0, inReview: 0, refunds: 0, expenses: 0, outstanding: 0, net: 0, donations: 0, donationsCollected: 0, mmsIncome: 0, sponsored: 0 } });
  });

  it("counts guest fees and lines marked MMS income as the organization's own income", () => {
    const open = { fees: [{ label: "Climb", amount: "800" }, { label: "Guest fee", amount: "450", isGuestFee: true }] };
    const batch = { type: "training", fees: [{ label: "Registration fee", amount: "1500", mmsIncome: true }, { label: "Venue", amount: "500" }] };
    const regs = [
      { climbId: "o1", status: "confirmed", memberType: "joiner" }, { climbId: "o1", status: "pending", memberType: "member" },
      { climbId: "o1", status: "cancelled", memberType: "joiner" }, { climbId: "b1", status: "confirmed", memberType: "member" },
    ];
    const { climbs, totals } = summarizeFinance(new Map([["o1", open], ["b1", batch]]), regs, new Map());
    expect(climbs.find((c) => c.climbId === "o1").mmsIncome).toBe(450);
    expect(climbs.find((c) => c.climbId === "b1").mmsIncome).toBe(1500);
    expect(totals.mmsIncome).toBe(1950);
  });

  it("reports sponsored fees apart from expected and outstanding (ADR 0027)", () => {
    const batch = { type: "training", fees: [{ label: "Venue", amount: "500", sponsorTrainees: true }, { label: "Shirt", amount: "350" }] };
    const { climbs, totals } = summarizeFinance(new Map([["b1", batch]]), [{ climbId: "b1", status: "confirmed" }, { climbId: "b1", status: "cancelled" }], new Map());
    expect(climbs[0]).toMatchObject({ expected: 350, outstanding: 350, sponsored: 500 });
    expect(totals.sponsored).toBe(500);
  });

  it("refreshes on demand for admins only", async () => {
    await expect(refreshFinanceNow({ auth: { uid: "m1" } })).rejects.toThrow("Only admins");
  });
});

describe("handover status (Finance #11)", () => {
  it("reads the Open Climb report", async () => {
    const { handoverOf } = await import("../../../src/backend/functions/src/scheduled/financeSummary.js");
    expect([undefined, { status: "draft" }, { status: "changes_requested" }, { status: "submitted", review: { status: "pending" } }, { status: "submitted", review: { status: "approved" } }].map(handoverOf))
      .toEqual(["no report", "no report", "report sent back", "report in review", "approved"]);
  });
});

describe("merch money (ADR 0017)", () => {
  const ts = (iso) => ({ toDate: () => new Date(iso) });
  it("totals live orders per item; a verified then cancelled order still counts as collected", async () => {
    const { summarizeMerch } = await import("../../../src/backend/functions/src/scheduled/financeSummary.js");
    const items = new Map([["m1", { title: "Shirt", orderDeadline: ts("2026-12-20T00:00:00Z") }]]);
    const orders = [
      { merchId: "m1", status: "pending", paymentStatus: "verified", total: 900, items: [{ size: "M", qty: 2 }] },
      { merchId: "m1", status: "pending", paymentStatus: "submitted", total: 450, items: [{ size: "L", qty: 1 }] },
      { merchId: "m1", status: "pending", paymentStatus: "unpaid", total: 450, items: [{ size: "S", qty: 1 }] },
      { merchId: "m1", status: "cancelled", paymentStatus: "unpaid", total: 450, items: [{ size: "S", qty: 1 }] },
    ];
    orders[0].verifiedAt = ts("2026-11-30T00:00:00Z");
    expect(summarizeMerch(items, orders, new Map([["m1", [{ label: "Supplier", amount: 600 }]]]))).toEqual([
      { merchId: "m1", title: "Shirt", date: "2026-12-20", orders: 3, pieces: 4, expected: 1800, verified: 900, inReview: 450, outstanding: 900, costs: 600, net: 300, paidByMonth: { "2026-11": 900 } },
    ]);
  });
});

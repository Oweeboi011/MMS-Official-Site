// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  docs: {},
  writes: [],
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
    collection: (name) => ({
      doc: (id = "audit-1") => ({ path: `${name}/${id}` }),
      where: (field, operator, value) => ({ path: `${name}?${field}${operator}${value}` }),
    }),
    runTransaction: async (operation) => operation({
      get: async ({ path }) => {
        if (path === "registrations?climbId==c1") {
          return { docs: [{ id: "reg-1", data: () => state.registration }] };
        }
        if (path === "users?groupsarray-containsexecom") {
          return { docs: [{ id: "execom-1" }] };
        }
        const data = state.docs[path];
        return { exists: data !== undefined, data: () => data };
      },
      set: (ref, value) => {
        state.writes.push(["set", ref.path, value]);
        state.docs[ref.path] = { ...state.docs[ref.path], ...value };
      },
      create: (ref, value) => {
        state.writes.push(["create", ref.path, value]);
        state.docs[ref.path] = value;
      },
      update: (ref, value) => {
        state.writes.push(["update", ref.path, value]);
        state.docs[ref.path] = { ...state.docs[ref.path], ...value };
      },
    }),
  },
}));

const { recordClimbCloseout, reviewClimbCloseout } = await import("../../../src/backend/functions/src/callables/closeouts.js");
const request = (uid, data, token = {}) => ({ auth: { uid, token }, data });
const reportInput = (status = "submitted", requestId = "request-1", expectedRevision = 0) => ({
  climbId: "c1",
  status,
  requestId,
  expectedRevision,
  narrative: "The group completed the route safely.",
  actualDates: "2026-01-03 to 2026-01-05",
  actualLocation: "Test trail",
  actualItinerary: "Reached camp and summit as planned.",
  feedback: "Improve water planning.",
  attendance: ["reg-1"],
  attendanceConfirmed: true,
  handoverDate: "2026-01-05",
  recipient: "ExeCom treasurer",
});

describe("Open Climb closeout callables", () => {
  beforeEach(() => {
    state.docs = {
      "users/lead-1": { role: "contributor", groups: [] },
      "users/execom-1": { role: "member", groups: ["execom"] },
      "climbs/c1": {
        type: "minor",
        status: "completed",
        title: "Mt. Test",
        dates: "2026-01-03 to 2026-01-05",
        location: "Test trail",
        fees: [{ label: "Registration", amount: "150", optional: false }],
        itinerary: [{ day: "Day 1", entries: [{ time: "07:00", activity: "Start" }] }],
      },
      "climbExpenses/c1": { items: [{ amount: 25 }] },
    };
    state.registration = {
      status: "confirmed",
      payments: [{ amount: 100, status: "verified" }],
      refunds: [{ amount: 5 }],
      guests: [],
    };
    state.writes = [];
  });


  it("saves the MMS template fields, the contacts at filing and per-line money (post climb report)", async () => {
    state.docs["users/lead-1"].name = "Cara Lead";
    state.docs["climbContacts/c1"] = { contacts: [{ role: "Guide", name: "Haidy", mobile: "0956", notes: "" }, { role: "Guide", name: "" }] };
    state.docs["climbExpenses/c1"] = { items: [{ label: "Porter fee", amount: 25 }] };
    const details = { classification: "Training Climb", category: "External", trailClass: "Class 4", elevation: "2600", stravaLink: "https://strava.app/x",
      officials: [{ role: "Team Leader", name: "Cara" }, { role: "", name: "" }], itinerary: [{ day: "Day 1", time: "07:00", activity: "Start", masl: "920" }],
      people: [{ name: "Ana", type: "Guest", positive: "Well organized", negative: "" }], preClimb: ["reg-1"], positivePoints: "Good pace" };
    await recordClimbCloseout(request("lead-1", { ...reportInput("draft"), details }));
    const saved = state.docs["climbCloseouts/c1"];
    expect(saved.postClimb.roster).toEqual([{ key: "reg-1", name: "Unnamed registrant" }]);
    expect(saved.postClimb).toMatchObject({ filedByName: "Cara Lead", contacts: [{ role: "Guide", name: "Haidy", mobile: "0956", notes: "" }] });
    expect(saved.postClimb.details).toMatchObject({ classification: "Training Climb", officials: [{ role: "Team Leader", name: "Cara" }], preClimb: ["reg-1"], kmUp: "" });
    expect(saved.financial.feeLines).toEqual([{ label: "Registration", expected: 150, collected: 95 }]);
    expect(saved.financial.participants).toEqual([{ name: "Unnamed registrant", amounts: [95] }]);
    expect(saved.financial.expenseLines).toEqual([{ label: "Porter fee", amount: 25 }]);
  });

  it("refuses bad template fields and pre-climb people not on the roster", async () => {
    await expect(recordClimbCloseout(request("lead-1", { ...reportInput("draft"), details: { stravaLink: "javascript:alert(1)" } }))).rejects.toMatchObject({ code: "invalid-argument" });
    await expect(recordClimbCloseout(request("lead-1", { ...reportInput("draft"), details: { trailName: "x".repeat(201) } }))).rejects.toMatchObject({ code: "invalid-argument" });
    await expect(recordClimbCloseout(request("lead-1", { ...reportInput("draft"), details: { preClimb: ["someone"] } }))).rejects.toMatchObject({ code: "failed-precondition" });
  });

  it("calculates finance and queues ExeCom review when the report is submitted", async () => {
    await expect(recordClimbCloseout(request("lead-1", reportInput()))).resolves.toEqual({ success: true });

    expect(state.docs["climbCloseouts/c1"]).toMatchObject({
      status: "submitted",
      postClimb: {
        narrative: "The group completed the route safely.",
        actualItinerary: "Reached camp and summit as planned.",
        attendance: ["reg-1"],
        attendanceConfirmed: true,
      },
      planSnapshot: null,
      historical: true,
      financial: {
        verifiedCollections: 100,
        refunds: 5,
        actualExpenses: 25,
        outstandingBalances: 55,
        unverifiedPayments: 0,
        unpricedRegistrations: 0,
        handoverAmount: 70,
      },
      review: { status: "pending" },
      submissionVersion: 1,
    });
    expect(state.docs["notifications/closeout_review_c1_1_execom-1"]).toMatchObject({
      type: "climb_closeout_review",
      userId: "execom-1",
    });
    expect(state.docs["climbCloseouts/c1/versions/1"]).toMatchObject({
      version: 1,
      submittedBy: "lead-1",
      postClimb: { actualLocation: "Test trail", attendance: ["reg-1"] },
      financial: { verifiedCollections: 100, outstandingBalances: 55 },
    });
  });

  it("deducts the prorated verified MMS income from the ExeCom handover", async () => {
    state.docs["climbs/c1"].fees = [
      { label: "Registration fee", amount: "100", mmsIncome: true },
      { label: "Permit", amount: "100" },
    ];
    state.registration.payments = [{ amount: 100, status: "verified" }];
    state.registration.refunds = [{ amount: 5 }];

    await expect(recordClimbCloseout(request("lead-1", reportInput("draft")))).resolves.toEqual({ success: true });

    expect(state.docs["climbCloseouts/c1"].financial).toMatchObject({
      verifiedCollections: 100,
      refunds: 5,
      actualExpenses: 25,
      mmsIncome: 47.5,
      handoverAmount: 22.5,
    });
  });

  it("does not create another version or review notice when a submission is retried", async () => {
    const input = reportInput();
    await recordClimbCloseout(request("lead-1", input));
    const writesAfterFirstSubmission = state.writes.length;

    await expect(recordClimbCloseout(request("lead-1", input))).resolves.toEqual({ success: true });

    expect(state.writes).toHaveLength(writesAfterFirstSubmission);
    expect(state.docs["climbCloseouts/c1"].submissionVersion).toBe(1);
    expect(state.docs["climbCloseouts/c1/versions/2"]).toBeUndefined();
  });

  it("rejects a delayed draft after a newer save without losing either the new draft or its retry", async () => {
    const first = reportInput("draft");
    const second = { ...reportInput("draft", "request-2", 1), narrative: "Newer draft." };
    await recordClimbCloseout(request("lead-1", first));
    await recordClimbCloseout(request("lead-1", second));
    const writes = state.writes.length;

    await expect(recordClimbCloseout(request("lead-1", first)))
      .rejects.toMatchObject({ code: "failed-precondition" });
    await expect(recordClimbCloseout(request("lead-1", second))).resolves.toEqual({ success: true });
    expect(state.writes).toHaveLength(writes);
    expect(state.docs["climbCloseouts/c1"].postClimb.narrative).toBe("Newer draft.");
  });

  it("rejects changed content using the same request ID instead of claiming it was saved", async () => {
    const input = reportInput("draft");
    await recordClimbCloseout(request("lead-1", input));

    await expect(recordClimbCloseout(request("lead-1", { ...input, narrative: "Changed draft." })))
      .rejects.toMatchObject({ code: "failed-precondition" });
    expect(state.docs["climbCloseouts/c1"].postClimb.narrative).toBe(input.narrative);
  });

  it("requires a handover date and recipient before submitting a surplus", async () => {
    await expect(recordClimbCloseout(request("lead-1", { ...reportInput(), handoverDate: "", recipient: "" })))
      .rejects.toMatchObject({ code: "failed-precondition" });
    expect(state.writes).toHaveLength(0);
  });

  it("keeps an unverified payment out of the balance credit and keeps cancelled cash in the reconciliation", async () => {
    state.registration.payments.push({ amount: 50, status: "submitted" });
    await recordClimbCloseout(request("lead-1", reportInput("draft")));
    expect(state.docs["climbCloseouts/c1"].financial).toMatchObject({
      outstandingBalances: 55, verifiedCollections: 100, unverifiedPayments: 50,
    });
    state.registration.status = "cancelled";
    await recordClimbCloseout(request("lead-1", reportInput("draft", "request-2", 1)));
    expect(state.docs["climbCloseouts/c1"].financial).toMatchObject({
      outstandingBalances: 0, verifiedCollections: 100, refunds: 5,
    });
  });

  it.each(["current", "snapshot"])("counts a partially unpriced %s once without losing known balances", async (source) => {
    const fees = [
      { label: "Registration", amount: "₱1,150.50", selected: true },
      { label: "Permit", amount: "TBA", selected: true },
      { label: "Guide", amount: "", selected: true },
    ];
    state.docs["climbs/c1"].fees = source === "current" ? fees : [];
    state.registration.feeBreakdown = source === "snapshot" ? fees : [];
    await recordClimbCloseout(request("lead-1", reportInput()));
    expect(state.docs["climbCloseouts/c1/versions/1"].financial).toMatchObject({
      outstandingBalances: 1055.5, unpricedRegistrations: 1,
    });
  });

  it("ignores unselected, self-paid and inapplicable guest fees and treats zero as priced", async () => {
    state.docs["climbs/c1"].fees = [
      { label: "Registration", amount: 0 },
      { label: "Permit", amount: "TBA", optional: true },
      { label: "Transport", amount: "TBA" },
      { label: "Guest", amount: "TBA", isGuestFee: true },
    ];
    state.registration.selfPaidFees = ["Transport"];
    await recordClimbCloseout(request("lead-1", reportInput("draft")));
    expect(state.docs["climbCloseouts/c1"].financial.unpricedRegistrations).toBe(0);
  });

  it("counts a registration without any fee schedule or snapshot lines as unpriced", async () => {
    state.docs["climbs/c1"].fees = [];
    state.registration.feeBreakdown = [];
    await recordClimbCloseout(request("lead-1", reportInput("draft")));
    expect(state.docs["climbCloseouts/c1"].financial.unpricedRegistrations).toBe(1);
  });

  it("requires actual climb details and confirmed attendance before filing", async () => {
    await expect(recordClimbCloseout(request("lead-1", {
      ...reportInput(),
      actualItinerary: "",
      attendanceConfirmed: false,
    }))).rejects.toMatchObject({ code: "invalid-argument" });
    expect(state.writes).toHaveLength(0);
  });

  it("preserves the plan snapshot seeded when the climb completed", async () => {
    const snapshot = { title: "Mt. Test", dates: "planned", location: "original", itinerary: [] };
    state.docs["climbCloseouts/c1"] = { status: "missing", planSnapshot: snapshot };
    await recordClimbCloseout(request("lead-1", reportInput()));
    expect(state.docs["climbCloseouts/c1"]).toMatchObject({ planSnapshot: snapshot, historical: false });
  });

  it("rejects attendance entries outside the current registration roster", async () => {
    await expect(recordClimbCloseout(request("lead-1", {
      ...reportInput(),
      attendance: ["someone-else"],
    }))).rejects.toMatchObject({ code: "failed-precondition" });
    expect(state.writes).toHaveLength(0);
  });

  it("rejects training, cancelled, and postponed climbs", async () => {
    for (const climb of [
      { type: "training", status: "completed" },
      { type: "minor", status: "cancelled" },
      { type: "minor", status: "completed", cancellationStatus: "postponed" },
    ]) {
      state.docs["climbs/c1"] = climb;
      await expect(recordClimbCloseout(request("lead-1", reportInput())))
        .rejects.toMatchObject({ code: "failed-precondition" });
    }
    expect(state.writes).toHaveLength(0);
  });

  it("allows only ExeCom to review and requires handover confirmation", async () => {
    await recordClimbCloseout(request("lead-1", reportInput()));
    const approval = { climbId: "c1", submissionVersion: 1, outcome: "approved", confirmHandover: false };

    await expect(reviewClimbCloseout(request("lead-1", approval)))
      .rejects.toMatchObject({ code: "permission-denied" });
    await expect(reviewClimbCloseout(request("execom-1", approval)))
      .rejects.toMatchObject({ code: "failed-precondition" });
    expect(state.docs["climbCloseouts/c1"].review.status).toBe("pending");

    await expect(reviewClimbCloseout(request("execom-1", { ...approval, confirmHandover: true })))
      .resolves.toEqual({ success: true });
    expect(state.docs["climbCloseouts/c1"].review)
      .toMatchObject({ status: "approved", handoverConfirmedBy: "execom-1" });
    expect(state.writes.filter(([kind, path]) => kind === "set" && path.startsWith("auditLog/"))).toHaveLength(1);
    expect(state.docs["notifications/closeout_result_c1_1_lead-1"])
      .toMatchObject({ type: "climb_closeout_review_result", userId: "lead-1" });
  });

  it("requires a correction note and unlocks corrections instead of approving", async () => {
    await recordClimbCloseout(request("lead-1", reportInput()));
    const correction = { climbId: "c1", submissionVersion: 1, outcome: "changes_requested", note: "" };
    await expect(reviewClimbCloseout(request("execom-1", correction)))
      .rejects.toMatchObject({ code: "invalid-argument" });
    await reviewClimbCloseout(request("execom-1", { ...correction, note: "Add the permit refund." }));

    expect(state.docs["climbCloseouts/c1"]).toMatchObject({
      status: "changes_requested",
      review: { status: "changes_requested", note: "Add the permit refund." },
    });
    await recordClimbCloseout(request("lead-1", reportInput("submitted", "request-2", 1)));
    expect(state.docs["climbCloseouts/c1/versions/1"]).toBeDefined();
    expect(state.docs["climbCloseouts/c1/versions/2"]).toMatchObject({ version: 2, submittedBy: "lead-1" });

    await expect(reviewClimbCloseout(request("execom-1", {
      climbId: "c1", submissionVersion: 1, outcome: "approved", confirmHandover: true,
    }))).rejects.toMatchObject({ code: "failed-precondition" });
    expect(state.docs["climbCloseouts/c1"].review.status).toBe("pending");
  });
});

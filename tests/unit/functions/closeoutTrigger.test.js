// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ docs: {}, writes: [] }));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "server-time" },
  Timestamp: { fromDate: (date) => date.toISOString() },
}));
vi.mock("firebase-functions/v2/firestore", () => ({
  onDocumentUpdated: (_options, handler) => handler,
}));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({
  db: {
    doc: (path) => ({ path }),
    collection: (name) => ({
      doc: (id) => ({ path: `${name}/${id}` }),
      where: (field, operator, value) => ({ path: `${name}?${field}${operator}${value}` }),
    }),
    runTransaction: async (operation) => operation({
      get: async ({ path }) => {
        if (path === "users?role==admin") return { docs: [{ id: "admin-1" }] };
        const data = state.docs[path];
        return { exists: data !== undefined, data: () => data };
      },
      create: (ref, value) => {
        state.writes.push(["create", ref.path]);
        state.docs[ref.path] = value;
      },
      update: (ref, value) => {
        state.writes.push(["update", ref.path]);
        state.docs[ref.path] = { ...state.docs[ref.path], ...value };
      },
      set: (ref, value) => {
        state.writes.push(["set", ref.path]);
        state.docs[ref.path] = value;
      },
    }),
  },
}));
vi.mock("../../../src/backend/functions/src/shared/registrationOps.js", () => ({
  getOfficerContacts: async () => [{ userId: "officer-1" }],
}));

const { onClimbCompletedForCloseout } = await import("../../../src/backend/functions/src/triggers/closeouts.js");

const event = {
  params: { climbId: "c1" },
  time: "2026-01-05T00:00:00.000Z",
  data: {
    before: { data: () => ({ status: "open" }) },
    after: { data: () => ({
      status: "completed",
      type: "minor",
      title: "Mt. Test",
      startDate: { toDate: () => new Date("2026-01-02T16:00:00Z") },
      endDate: { toDate: () => new Date("2026-01-04T16:00:00Z") },
      location: "Trail",
      itinerary: [{ day: "Day 1", entries: [{ time: "07:00", activity: "Start" }] }],
    }) },
  },
};

describe("Open Climb closeout completion trigger", () => {
  beforeEach(() => {
    state.docs = { "climbs/c1": event.data.after.data(), "users/officer-1": { role: "contributor" } };
    state.writes = [];
  });

  it("snapshots the original plan and notifies assigned officers once", async () => {
    await onClimbCompletedForCloseout(event);
    await onClimbCompletedForCloseout(event);

    expect(state.docs["climbCloseouts/c1"]).toMatchObject({
      status: "missing",
      historical: false,
      planSnapshot: {
        title: "Mt. Test",
        dates: "2026-01-03 to 2026-01-05",
        location: "Trail",
        itinerary: [{ day: "Day 1", entries: [{ time: "07:00", activity: "Start" }] }],
      },
      completionRecordedAt: "server-time",
    });
    expect(state.docs["notifications/closeout_required_c1_officer-1"]).toMatchObject({
      userId: "officer-1",
      type: "climb_closeout_required",
      link: "/admin/climbs/c1",
    });
    expect(state.writes.filter(([kind, path]) => kind === "create" && path === "climbCloseouts/c1")).toHaveLength(1);
    expect(state.writes.filter(([kind, path]) => kind === "set" && path === "notifications/closeout_required_c1_officer-1")).toHaveLength(1);
  });

  it.each([
    [{ dateLabel: "January weekend" }, "January weekend"],
    [{ startDate: "2026-01-03", endDate: "2026-01-03" }, "2026-01-03"],
    [{ startDate: null, endDate: null, dates: "Legacy plan" }, "Legacy plan"],
  ])("records a label override, single day or legacy plan: %s", async (fields, expected) => {
    const climb = { ...event.data.after.data(), ...fields };
    await onClimbCompletedForCloseout({ ...event, data: { ...event.data, after: { data: () => climb } } });
    expect(state.docs["climbCloseouts/c1"].planSnapshot.dates).toBe(expected);
  });

  it.each([undefined, { role: "member" }])("alerts admins instead of officers unable to file: %s", async (account) => {
    state.docs["users/officer-1"] = account;
    await onClimbCompletedForCloseout(event);
    expect(state.docs["climbCloseouts/c1"].officerAssignmentMissing).toBe(true);
    expect(state.docs["notifications/closeout_required_c1_officer-1"]).toBeUndefined();
    expect(state.docs["notifications/closeout_assignment_c1_admin-1"]).toMatchObject({
      userId: "admin-1", link: "/admin/closeouts",
    });
  });

  it("fills completion metadata without overwriting a filed report or alerting again", async () => {
    state.docs["climbCloseouts/c1"] = {
      status: "submitted",
      postClimb: { narrative: "Already filed." },
      planSnapshot: null,
    };

    await onClimbCompletedForCloseout(event);

    expect(state.docs["climbCloseouts/c1"]).toMatchObject({
      status: "submitted",
      postClimb: { narrative: "Already filed." },
      planSnapshot: { title: "Mt. Test" },
      historical: false,
      completionRecordedAt: "server-time",
    });
    expect(state.writes.some(([kind, path]) => kind === "update" && path === "climbCloseouts/c1")).toBe(true);
    expect(state.docs["notifications/closeout_required_c1_officer-1"]).toBeUndefined();
  });

  it("ignores a completion event that arrives after the climb is postponed", async () => {
    state.docs["climbs/c1"].cancellationStatus = "postponed";
    await onClimbCompletedForCloseout(event);
    expect(state.docs["climbCloseouts/c1"]).toBeUndefined();
    expect(state.docs["notifications/closeout_required_c1_officer-1"]).toBeUndefined();
  });
});

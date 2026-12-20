// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  reports: [],
  climbs: {},
  officers: {},
  notifications: [],
  beforeReminder: undefined,
}));

vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({
  db: {
    collection: (name) => ({
      get: async () => ({
        docs: name === "climbCloseouts"
          ? state.reports.map((report) => ({ ref: { path: `climbCloseouts/${report.climbId}` }, data: () => report }))
          : [],
      }),
      where: (field, operator, value) => ({ path: `${name}?${field}${operator}${value}` }),
    }),
    doc: (path) => ({ path, get: async () => snapshot(path) }),
    runTransaction: async (action) => {
      state.beforeReminder?.();
      return action({
        get: async (ref) => snapshot(ref.path),
        update: (ref, fields) => Object.assign(snapshot(ref.path).data(), fields),
      });
    },
  },
}));
function snapshot(path) {
  if (path === "users?role==admin") return { docs: [{ id: "admin-1" }] };
  const [collection, id] = path.split("/");
  let row;
  if (collection === "climbs") row = state.climbs[id];
  else if (collection === "users") row = state.users[id];
  else if (collection === "climbCloseouts") row = state.reports.find((r) => r.climbId === id);
  else row = state.notifications.find((n) => n.id === id);
  return { exists: row !== undefined, data: () => row };
}
vi.mock("../../../src/backend/functions/src/shared/registrationOps.js", () => ({
  createNotification: async (notification) => state.notifications.push(notification),
  getOfficerContacts: async (climbId) => state.officers[climbId] ?? [],
}));

const { remindOpenClimbCloseouts } = await import("../../../src/backend/functions/src/scheduled/closeouts.js");

describe("Open Climb closeout reminders", () => {
  beforeEach(() => {
    state.reports = [];
    state.climbs = {};
    state.officers = {};
    state.users = { "lead-1": { role: "contributor" } };
    state.notifications = [];
    state.beforeReminder = undefined;
  });

  it("reminds assigned officers weekly and escalates missing account links to admins", async () => {
    const now = 10 * 86400000;
    state.reports = [{ climbId: "c1", status: "draft", dueAt: { toMillis: () => now - 8 * 86400000 }, officerAssignmentMissing: true }];
    state.climbs.c1 = { type: "minor", status: "completed", title: "Mt. Test" };
    state.officers.c1 = [{ userId: "lead-1" }, { name: "Unlinked officer" }];

    await expect(remindOpenClimbCloseouts(now)).resolves.toEqual({ overdue: 1, notifications: 2 });
    expect(state.notifications.map((item) => item.userId).sort()).toEqual(["admin-1", "lead-1"]);
    expect(state.notifications[0]).toMatchObject({
      type: "climb_closeout_overdue",
      message: expect.stringContaining("A draft is saved but not submitted."),
      id: expect.stringContaining("_1"),
    });
  });

  it("redirects reminders to admins when access changes and stops escalation after repair", async () => {
    const week = 7 * 86400000;
    state.reports = [{ climbId: "c1", status: "missing", dueAt: 1, officerAssignmentMissing: false }];
    state.climbs.c1 = { type: "minor", status: "completed" };
    state.officers.c1 = [{ userId: "lead-1" }];
    state.users["lead-1"].role = "member";
    await remindOpenClimbCloseouts(10);
    expect(state.notifications.map((item) => item.userId)).toEqual(["admin-1"]);
    expect(state.reports[0].officerAssignmentMissing).toBe(true);

    state.users["lead-1"].role = "contributor";
    await remindOpenClimbCloseouts(week + 10);
    expect(state.notifications.map((item) => item.userId)).toEqual(["admin-1", "lead-1"]);
    expect(state.reports[0].officerAssignmentMissing).toBe(false);
  });

  it("skips filed, training, postponed and cancelled climbs", async () => {
    const dueAt = { toMillis: () => 1 };
    state.reports = [
      { climbId: "filed", status: "submitted", dueAt },
      { climbId: "training", status: "missing", dueAt },
      { climbId: "postponed", status: "missing", dueAt },
      { climbId: "cancelled", status: "missing", dueAt },
    ];
    state.climbs = {
      filed: { type: "minor", status: "completed" },
      training: { type: "training", status: "completed" },
      postponed: { type: "minor", status: "completed", cancellationStatus: "postponed" },
      cancelled: { type: "minor", status: "cancelled" },
    };

    await expect(remindOpenClimbCloseouts(100)).resolves.toEqual({ overdue: 0, notifications: 0 });
    expect(state.notifications).toHaveLength(0);
  });

  it("keeps an already read reminder and sends a fresh reminder only for the next week", async () => {
    const week = 7 * 86400000;
    state.reports = [{ climbId: "c1", status: "missing", dueAt: { toMillis: () => 1 } }];
    state.climbs.c1 = { type: "minor", status: "completed" };
    state.officers.c1 = [{ userId: "lead-1" }];
    await remindOpenClimbCloseouts(10);
    state.notifications[0].read = true;
    await expect(remindOpenClimbCloseouts(11)).resolves.toEqual({ overdue: 1, notifications: 0 });
    expect(state.notifications).toHaveLength(1);
    expect(state.notifications[0].read).toBe(true);
    await expect(remindOpenClimbCloseouts(week + 2)).resolves.toEqual({ overdue: 1, notifications: 1 });
    expect(state.notifications).toHaveLength(2);
  });

  it("does not remind officers if the report is filed after the initial scan", async () => {
    state.reports = [{ climbId: "c1", status: "draft", dueAt: { toMillis: () => 1 } }];
    state.climbs.c1 = { type: "minor", status: "completed" };
    state.officers.c1 = [{ userId: "lead-1" }];
    state.beforeReminder = () => { state.reports = [{ ...state.reports[0], status: "submitted" }]; };
    await expect(remindOpenClimbCloseouts(10)).resolves.toEqual({ overdue: 0, notifications: 0 });
    expect(state.notifications).toHaveLength(0);
  });
});

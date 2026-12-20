// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";

const { db, notify, error } = vi.hoisted(() => ({ db: {}, notify: vi.fn(), error: vi.fn() }));
vi.mock("firebase-functions/v2/scheduler", () => ({ onSchedule: (_options, run) => run }));
vi.mock("firebase-functions/logger", () => ({ error, info: vi.fn() }));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({ db }));
vi.mock("../../../src/backend/functions/src/shared/registrationOps.js", async (importOriginal) => ({
  ...await importOriginal(),
  createNotification: notify,
  getOfficerContacts: async () => [{ userId: "lead" }],
}));
vi.mock("../../../src/backend/functions/src/email/sendEmail.js", () => ({ sendEmail: vi.fn() }));
const { sendReminderNotifications } = await import("../../../src/backend/functions/src/scheduled/reminders.js");

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.clearAllMocks();
});

it.each([
  ["invalid schedule", null],
  ["malformed fee line", [null]],
])("skips Training pricing (%s) without losing paperwork, upcoming, other balances or closeouts", async (_, fees) => {
  vi.stubEnv("REMINDERS_ENABLED", "true");
  vi.useFakeTimers({ now: Date.UTC(2026, 11, 20) });
  const training = {
    type: "training", title: "Course", startDate: { toDate: () => new Date(Date.now() + 86400000) },
    fees: [{ label: "Course", amount: "900" }],
  };
  const rows = {
    "climbs/bad": training,
    "trainingClimbFees/bad": { fees },
    "climbs/good": training,
    "trainingClimbFees/good": { fees: [{ label: "Course", amount: "300" }] },
    "climbs/ended": { type: "minor", status: "completed" },
    "users/lead": { role: "contributor" },
    "climbCloseouts/ended": { climbId: "ended", status: "missing", dueAt: { toMillis: () => Date.now() - 1 } },
  };
  const registrations = ["bad", "good"].map((id) => ({
    id, data: () => ({
      climbId: id, userId: id, status: "confirmed", paymentStatus: "verified", amountPaid: "100",
      feeBreakdown: [{ label: "Course", amount: "800", selected: true }],
    }),
  }));
  const set = vi.fn().mockResolvedValue(undefined);
  db.doc = (path) => ({ set, get: async () => ({ exists: path in rows, data: () => rows[path] }) });
  db.collection = (name) => ({
    where: () => ({ get: async () => ({ docs: name === "registrations" ? registrations : [] }) }),
    get: async () => ({ docs: [{ ref: db.doc("climbCloseouts/ended"), data: () => rows["climbCloseouts/ended"] }] }),
  });
  db.runTransaction = (run) => run({ get: (ref) => ref.get() });

  await sendReminderNotifications();

  const notices = notify.mock.calls.map(([notice]) => notice);
  expect(notices.filter((notice) => notice.type === "payment_reminder")).toEqual([
    expect.objectContaining({ userId: "good", message: expect.stringContaining("₱200 still to go") }),
  ]);
  expect(notices).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: "waiver_bad" }),
    expect.objectContaining({ id: "upcoming1_bad" }),
    expect.objectContaining({ type: "climb_closeout_overdue", userId: "lead" }),
  ]));
  expect(error).toHaveBeenCalledWith(expect.stringMatching(/pricing|fee/i), expect.objectContaining({ climbId: "bad" }));
});

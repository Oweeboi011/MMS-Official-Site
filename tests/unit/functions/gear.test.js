// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

const batch = vi.hoisted(() => ({ set: vi.fn(), get: vi.fn(async (path) => ({ exists: path !== "users/gone" })) }));
vi.mock("firebase-functions/v2/firestore", () => ({ onDocumentWritten: (_options, run) => run }));
vi.mock("firebase-functions/logger", () => ({ error: vi.fn() }));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({ db: { doc: (path) => path, runTransaction: (run) => run(batch) } }));
import { gearNotices } from "../../../src/backend/functions/src/scheduled/gearReminderMessages.js";
import { gearChanges } from "../../../src/backend/functions/src/shared/gearHistory.js";
import { forgetGearHolder } from "../../../src/backend/functions/src/shared/gearPrivacy.js";
import { onGearWritten } from "../../../src/backend/functions/src/triggers/gear.js";

const held = (uid, qty, due = "") => ({ uid, name: uid.toUpperCase(), qty, due });
const tent = (...holders) => ({ name: "Tent", holders });

describe("gear history", () => {
  it("records who took and returned, and nothing when holders are unchanged", () => {
    expect(gearChanges(undefined, tent(held("a", "2", "2027-01-10")))).toEqual([{ gear: "Tent", uid: "a", name: "A", kind: "took", qty: 2, due: "2027-01-10" }]);
    expect(gearChanges(tent(held("a", "2"), held("b", "1")), tent(held("a", "1")))).toMatchObject([{ uid: "a", kind: "returned", qty: 1 }, { uid: "b", kind: "returned", qty: 1 }]);
    expect(gearChanges(tent(held("a", "2")), { ...tent(held("a", "1"), held("a", "1", "2027-02-01")), notes: "x" })).toEqual([]);
  });
  it("does not call it returned when the item itself is deleted", () => {
    expect(gearChanges(tent(held("a", "1")), undefined)).toMatchObject([{ kind: "removed", gear: "Tent" }]);
  });
  it("gives a second loan its own due date, and drops one that is no date", () => {
    expect(gearChanges(tent(held("a", "1", "2027-01-05")), tent(held("a", "1", "2027-01-05"), held("a", "2", "2027-02-01")))).toMatchObject([{ kind: "took", qty: 2, due: "2027-02-01" }]);
    expect(gearChanges(undefined, tent(held("a", "1", "TBA")))).toMatchObject([{ kind: "took", due: "" }]);
  });
  it("records nothing when a holder is only linked to their account", () => {
    expect(gearChanges(tent({ name: "Ana", qty: "2" }), tent({ uid: "a", name: "Ana", qty: "2" }))).toEqual([]);
  });
  it("forgets a deleted account in gear and history, without recording a return", async () => {
    const before = tent(held("a", "1"), held("b", "1"));
    let stored = before;
    const snap = () => ({ ref: "gear/g1", data: () => stored });
    const update = vi.fn();
    await forgetGearHolder({
      collection: (name) => name === "gear" ? { get: async () => ({ docs: [snap()] }) } : { where: () => ({ get: async () => ({ docs: [{ ref: { update } }] }) }) },
      runTransaction: (run) => run({ get: async () => snap(), update: (_ref, data) => { stored = { ...stored, ...data }; } }),
    }, "a");
    expect(stored.holders).toMatchObject([{ uid: "", name: "Deleted account", qty: "1" }, { uid: "b" }]);
    expect(update).toHaveBeenCalledWith({ uid: "", name: "Deleted account" });
    expect(gearChanges(before, stored)).toEqual([]);
    expect(gearChanges(stored, tent(held("b", "1")))).toMatchObject([{ uid: "", name: "Deleted account", kind: "returned" }]);
  });
  it("stops retrying an old event", async () => {
    batch.set.mockClear();
    await onGearWritten({ id: "e0", time: "2020-01-01T00:00:00Z", params: { gearId: "g1" }, data: { after: { data: () => tent(held("a", "1")) } } });
    expect(batch.set).not.toHaveBeenCalled();
  });
  it("uses the event for ids and time, so a redelivery never doubles an entry", async () => {
    const event = { id: "e1", time: new Date().toISOString(), params: { gearId: "g1" }, data: { before: undefined, after: { data: () => tent(held("a", "1")) } } };
    await onGearWritten(event);
    await onGearWritten(event);
    expect(batch.set.mock.calls.map(([path]) => path)).toEqual(["gearHistory/e1-0", "gearHistory/e1-0"]);
    expect(batch.set.mock.calls[0][1]).toMatchObject({ gearId: "g1", kind: "took" });
  });
});

describe("gear history edge cases", () => {
  it("keeps the due date of a second loan identical to the first", () => {
    const row = held("a", "1", "2027-01-10");
    expect(gearChanges(tent(row), tent(row, row))).toMatchObject([{ kind: "took", qty: 1, due: "2027-01-10" }]);
  });
  it("still records others when a deleted account's count changes in the same save", () => {
    const gone = (qty) => ({ uid: "", name: "Deleted account", qty });
    expect(gearChanges(tent(gone("1")), tent(gone("2"), held("a", "1")))).toMatchObject([{ name: "Deleted account", qty: 1 }, { uid: "a", kind: "took" }]);
  });
  it("leaves out the name when the account was deleted before a retry", async () => {
    batch.set.mockClear();
    await onGearWritten({ id: "e2", time: new Date().toISOString(), params: { gearId: "g1" }, data: { after: { data: () => tent(held("gone", "1")) } } });
    expect(batch.set.mock.calls[0][1]).toMatchObject({ uid: "", name: "Deleted account", kind: "took" });
  });
});

describe("gear reminders", () => {
  const days = (today) => gearNotices([tent(held("a", "1", "2027-01-10"))], today).length;
  it("nudges the day before, the day after, then weekly", () => {
    const sent = Array.from({ length: 20 }, (_, i) => `2027-01-${String(i + 5).padStart(2, "0")}`).filter(days);
    expect(sent).toEqual(["2027-01-09", "2027-01-11", "2027-01-18"]);
  });
  it("sends one notice per person for all their gear, skipping rows with no account or date", () => {
    const notices = gearNotices([tent(held("a", "1", "2027-01-10"), held("", "1", "2027-01-10"), held("b", "1")), { name: "Rope", holders: [held("a", "2", "2027-01-12")] }, { name: "Radio" }], "2027-01-11");
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({ userId: "a", id: "gear-due-a-2027-01-11", title: "MMS gear to return", link: "/account/details" });
    expect(notices[0].message).toMatch(/^Past due: Tent × 1 \(Jan 10\)\. Due tomorrow: Rope × 2 \(Jan 12\)\./);
  });
});

// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ docs: {}, entries: [], calls: [], failures: [], failFor: "" }));
const handler = (_options, fn) => fn;
vi.mock("firebase-functions/logger", () => ({ info: () => {}, error: () => {} }));
vi.mock("firebase-functions/v2/firestore", () => ({ onDocumentCreated: handler, onDocumentUpdated: handler, onDocumentWritten: handler }));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({
  db: {
    doc: (path) => ({ get: async () => ({ data: () => state.docs[path] }) }),
    collection: () => ({ where: () => ({ get: async () => ({ docs: state.entries.map((e) => ({ data: () => e })) }) }) }),
  },
}));
vi.mock("../../../src/backend/functions/src/shared/registrationOps.js", () => ({ logFailedRequest: async (f) => { state.failures.push(f); } }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: {} }));
vi.mock("../../../src/backend/functions/src/shared/staffRegistration.js", async (original) => ({
  ...(await original()),
  registerStaff: async (_db, climbId, person, _title, statuses) => {
    if (person.uid === state.failFor) throw new Error("no");
    state.calls.push([climbId, person.uid, statuses]);
    return "registered";
  },
}));
const { onStaffAttended, onTrainingEventStaffed, onTrainingRecordOpened } = await import("../../../src/backend/functions/src/triggers/staffRegistration.js");

const entry = { page: "calendar", status: "published", title: "BMC", data: { kind: "training", trainingRecordId: "b27", officers: JSON.stringify([{ uid: "o1", name: "Leslie", role: "Officer" }]), speakers: JSON.stringify([{ uid: "s1", name: "Bojo" }]) } };
const snap = (data) => ({ data: () => data });
const change = (before, after) => ({ params: { climbId: "b27" }, data: { before: snap(before), after: snap(after) } });

describe("staff registration triggers", () => {
  beforeEach(() => Object.assign(state, { docs: {}, entries: [entry], calls: [], failures: [], failFor: "" }));

  it("registers everyone on publishing; one failure is logged and the rest go on", async () => {
    state.failFor = "s1";
    await onTrainingEventStaffed(change(undefined, entry));
    expect(state.calls).toEqual([["b27", "o1", undefined]]);
    expect(state.failures).toMatchObject([{ userId: "s1", climbId: "b27" }]);
  });

  it("registers staff already listed when the record opens, once", async () => {
    await onTrainingRecordOpened(change({ type: "training", status: "planned" }, { type: "training", status: "open" }));
    expect(state.calls).toHaveLength(2);
    await onTrainingRecordOpened(change({ type: "training", status: "open" }, { type: "training", status: "closed" }));
    await onTrainingRecordOpened(change({ type: "minor", status: "draft" }, { type: "minor", status: "open" }));
    expect(state.calls).toHaveLength(2);
  });

  it("registers only the person ticked Attended, even once the record is completed", async () => {
    state.docs = { "eventRosterOwners/ev": { entryId: "e1" }, "contentEntries/e1": entry };
    await onStaffAttended({ data: snap({ eventId: "ev", uid: "s1" }) });
    expect(state.calls).toEqual([["b27", "s1", ["open", "closed", "completed"]]]);
    await onStaffAttended({ data: snap({ eventId: "climb-roster", uid: "s1" }) });
    expect(state.calls).toHaveLength(1);
  });
});

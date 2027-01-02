// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "server-time" } }));
const { amountDueText, eventStaff, linkedRecord, newStaff, registerStaff } = await import("../../../src/backend/functions/src/shared/staffRegistration.js");

const officers = [{ uid: "o1", name: "Leslie", role: "Training officer" }];
const speakers = [{ uid: "s1", name: "Bojo" }, { uid: "o1", name: "Leslie" }, { uid: "", name: "Outside speaker" }];
const entry = (data = {}, extra = {}) => ({
  page: "calendar", status: "published", title: "BMC Proper", ...extra,
  data: { kind: "training", trainingRecordId: "b27", officers: JSON.stringify(officers), speakers: JSON.stringify(speakers), ...data },
});
const leslie = { uid: "o1", name: "Leslie", role: "officer" };
const bojo = { uid: "s1", name: "Bojo", role: "speaker" };

let docs;
const db = {
  doc: (path) => ({ path, id: path.split("/").pop() }),
  collection: (name) => ({ doc: () => ({ path: `${name}/new`, id: "new" }) }),
  runTransaction: (job) => job({
    get: async ({ path }) => ({ exists: path in docs, data: () => docs[path] }),
    create: ({ path }, v) => {
      if (path in docs) throw new Error("exists");
      docs[path] = v;
    },
    update: ({ path }, v) => { docs[path] = { ...docs[path], ...v }; },
  }),
};

describe("who registers", () => {
  it("lists people with an account once, officer over speaker", () => {
    expect(eventStaff(entry())).toEqual(expect.arrayContaining([leslie, bojo]));
    expect(eventStaff(entry())).toHaveLength(2);
    expect(eventStaff(entry({ officers: "not json", speakers: "" }))).toEqual([]);
  });

  it("sees a role change, and an officer row wins over any speaker row", () => {
    const twice = entry({ speakers: "", officers: JSON.stringify([...officers, { uid: "o1", name: "Leslie", role: "Speaker" }]) });
    expect(eventStaff(twice)).toEqual([leslie]);
    expect(newStaff(entry({ officers: "[]" }), entry())).toEqual([leslie]); // speaker before, officer now
  });

  it("needs a published, linked training", () => {
    expect(linkedRecord(entry())).toBe("b27");
    for (const e of [undefined, entry({}, { status: "pending" }), entry({ kind: "climb" }), entry({ removed: "1" }), entry({ trainingRecordId: "" })]) expect(linkedRecord(e)).toBe("");
  });

  it("takes everyone on publishing or linking, then only people added later", () => {
    expect(newStaff(undefined, entry())).toHaveLength(2);
    expect(newStaff(entry({ trainingRecordId: "" }), entry())).toHaveLength(2);
    expect(newStaff(entry(), entry({ details: "typo fixed" }))).toEqual([]);
    expect(newStaff(entry({ speakers: "[]" }), entry())).toEqual([bojo]);
    expect(newStaff(entry(), undefined)).toEqual([]);
  });
});

it("says what they owe before the event", () => {
  const climb = { type: "training", fees: [{ label: "Registration", amount: "4500", traineesOnly: true }, { label: "Entrance", amount: "190" }, { label: "Misc", amount: "190" }] };
  expect(amountDueText({ userId: "s1", staffRole: "speaker" }, climb, "Jan 11")).toBe("You have nothing to pay.");
  expect(amountDueText({ userId: "o1", staffRole: "officer" }, climb, "Jan 11")).toBe("Please pay ₱380 before the event, by Jan 11: send your GCash proof from My Climbs.");
  expect(amountDueText({ userId: "o1", staffRole: "officer" }, { type: "training", fees: [{ label: "Bus", amount: "TBA" }] }, "")).toBe("Check My Climbs for the fees.");
  expect(amountDueText({ userId: "o1", staffRole: "officer" }, climb, "")).toBe("Please pay ₱380: send your GCash proof from My Climbs."); // after the due date
});

describe("registering", () => {
  const add = (person, statuses) => registerStaff(db, "b27", person, "BMC Proper", statuses);
  beforeEach(() => {
    docs = { "climbs/b27": { type: "training", status: "open", title: "BMCM 2027" }, "users/s1": { displayName: "Bojo C", email: "B@x.test", accountType: "member", membershipStage: "full" } };
  });

  it("creates one confirmed, unpaid registration with its claim, and repeats safely", async () => {
    expect(await add(bojo)).toBe("registered");
    expect(docs["registrations/new"]).toMatchObject({ climbId: "b27", userId: "s1", name: "Bojo C", email: "b@x.test", memberType: "member", status: "confirmed", paymentStatus: "unpaid", staffRole: "speaker", autoRegistered: true });
    expect(docs["registrationClaims/s1/climbs/b27"]).toEqual({ registrationId: "new" });
    expect(await add(bojo)).toBe("already registered");
  });

  it("marks someone with no fee to pay, keeps saved experience, and upgrades a speaker to officer", async () => {
    docs["trainingClimbFees/b27"] = { fees: [{ label: "Registration", amount: "4500", traineesOnly: true }, { label: "Entrance", amount: "190" }] };
    await add(bojo);
    expect(docs["registrations/new"]).toMatchObject({ paymentStatus: "none", experienceLevel: "" });
    expect(await add({ ...bojo, role: "officer" })).toBe("role added");
    expect(await add(bojo)).toBe("already registered");
    expect(docs["registrations/new"].staffRole).toBe("officer");
  });

  it("saves their committees, so fees sponsored for those are not owed (ADR 0027)", async () => {
    docs["users/o1"] = { groups: ["tcom"], memberNo: "1" };
    docs["trainingClimbFees/b27"] = { fees: [{ label: "Entrance", amount: "190", sponsorTcom: true }] };
    await add(leslie);
    expect(docs["registrations/new"]).toMatchObject({ committees: ["tcom"], paymentStatus: "none" });
  });

  it("keeps a registration they made, adding only the role; a cancelled one stays cancelled", async () => {
    docs["registrationClaims/s1/climbs/b27"] = { registrationId: "r1" };
    docs["registrations/r1"] = { status: "pending", amountPaid: 500 };
    expect(await add(bojo)).toBe("role added");
    expect(docs["registrations/r1"]).toMatchObject({ status: "pending", amountPaid: 500, staffRole: "speaker" });
    docs["registrations/r1"] = { status: "cancelled" };
    await add(bojo);
    expect(docs["registrations/r1"]).toEqual({ status: "cancelled" });
  });

  it("leaves out trainees, missing accounts and records not open", async () => {
    docs["users/t1"] = { membershipStage: "trainee" };
    expect(await add({ ...bojo, uid: "t1" })).toBe("not staff");
    expect(await add({ ...bojo, uid: "gone" })).toBe("not staff");
    docs["users/f1"] = { membershipStage: "trainee", memberNo: "2015-012" };
    expect(await add({ ...bojo, uid: "f1" })).toBe("registered"); // a member number means full-fledged
    delete docs["registrations/new"]; // the fake always hands out this id
    docs["climbs/b27"].status = "completed";
    expect(await add(bojo)).toBe("record not open");
    expect(await add(bojo, ["completed"])).toBe("registered"); // ticked Attended afterwards
  });
});

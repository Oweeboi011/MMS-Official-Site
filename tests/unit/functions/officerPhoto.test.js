// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("firebase-functions/v2/firestore", () => ({ onDocumentWritten: (_opts, fn) => fn }));
const store = vi.hoisted(() => ({ docs: {}, deleted: [], updates: [] }));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({
  db: { doc: (path) => ({
    get: async () => ({ exists: path in store.docs, data: () => store.docs[path] }),
    set: async (d) => { store.docs[path] = d; },
    delete: async () => { delete store.docs[path]; },
    update: async (d) => { store.updates.push([path, d]); },
  }) },
}));
vi.mock("firebase-admin/storage", () => ({ getStorage: () => ({ bucket: () => ({ deleteFiles: async ({ prefix }) => { store.deleted.push(prefix); } }) }) }));
const { dropOfficerPhoto, photoPlan, syncOfficerPhoto } = await import("../../../src/backend/functions/src/triggers/officerPhoto.js");
const written = (uid, before, after) => ({ params: { uid }, data: { before: { data: () => before }, after: { data: () => after } } });

describe("photoPlan", () => {
  it("publishes the photo on the picked card only when there is a photo", () => {
    expect(photoPlan({}, { leadershipCard: "o1", hasPhoto: true })).toEqual({ clear: [], publish: "o1" });
    expect(photoPlan({ leadershipCard: "o1", hasPhoto: true }, { leadershipCard: "o1" })).toEqual({ clear: ["o1"], publish: "" });
  });

  it("clears the old card when the officer moves or unpicks it", () => {
    expect(photoPlan({ leadershipCard: "o1", hasPhoto: true }, { leadershipCard: "o2", hasPhoto: true })).toEqual({ clear: ["o1"], publish: "o2" });
    expect(photoPlan({ leadershipCard: "o1", hasPhoto: true }, { hasPhoto: true })).toEqual({ clear: ["o1"], publish: "" });
    expect(photoPlan({ leadershipCard: "o1" }, undefined)).toEqual({ clear: ["o1"], publish: "" });
  });

  it("does nothing for members who never picked a card", () => {
    expect(photoPlan({ hasPhoto: true }, { hasPhoto: true, fullName: "Ana" })).toEqual({ clear: [], publish: "" });
  });
});

describe("officer photo effects", () => {
  beforeEach(() => { store.docs = { "officerPhotoOwners/o1": { uid: "ana" } }; store.deleted = []; store.updates = []; });

  it("never clears a card another officer now shows on", async () => {
    await syncOfficerPhoto(written("ben", { leadershipCard: "o1", hasPhoto: true }, { hasPhoto: true }));
    expect(store.deleted).toEqual([]);
    await syncOfficerPhoto(written("ana", { leadershipCard: "o1", hasPhoto: true }, { hasPhoto: true }));
    expect(store.deleted).toEqual(["officer-photos/o1/"]);
    expect(store.docs["officerPhotoOwners/o1"]).toBeUndefined();
  });

  it("removes the photo of a deleted card, not of an edited one", async () => {
    await dropOfficerPhoto({ params: { id: "o1" }, data: { after: { exists: true } } });
    expect(store.deleted).toEqual([]);
    await dropOfficerPhoto({ params: { id: "o1" }, data: { after: { exists: false } } });
    expect(store.deleted).toEqual(["officer-photos/o1/"]);
  });
});


// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase-functions/v2/firestore", () => ({ onDocumentWritten: (_opts, fn) => fn }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { delete: () => "DELETE" } }));
const store = vi.hoisted(() => ({ docs: {}, deleted: [], saved: [] }));
const docRef = (path) => ({
  get: async () => ({ exists: path in store.docs, data: () => store.docs[path] }),
  set: async (d) => { store.docs[path] = d; },
  delete: async () => { delete store.docs[path]; },
  update: async (d) => { store.docs[path] = { ...store.docs[path], ...d }; },
});
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({
  db: {
    doc: docRef,
    collection: (name) => ({ where: (_f, _op, uid) => ({ get: async () => ({
      docs: Object.entries(store.docs).filter(([p, d]) => p.startsWith(`${name}/`) && d.uid === uid).map(([p, d]) => ({ ref: docRef(p), data: () => d })),
    }) }) }),
  },
}));
vi.mock("firebase-admin/storage", () => ({ getStorage: () => ({ bucket: () => ({
  name: "b",
  deleteFiles: async ({ prefix }) => { store.deleted.push(prefix); },
  file: (path) => ({ download: async () => [Buffer.from("x")], getMetadata: async () => [{ contentType: "image/jpeg" }], save: async () => { store.saved.push(path); }, delete: async () => { store.deleted.push(path); } }),
}) }) }));
const { linkPublicPhoto, photoChanged, showsPublicly, syncPublicPhoto } = await import("../../../src/backend/functions/src/triggers/publicPhoto.js");
const details = (uid, after, before = {}) => ({ params: { uid }, data: { before: { data: () => before }, after: { data: () => after } } });
const ON = { publicPhoto: true, hasPhoto: true, photoShared: true };
const card = (id, before, after) => ({ params: { id }, data: { before: { data: () => before }, after: { data: () => after, ref: docRef(`officers/${id}`) } } });
const photoOf = (id) => store.docs[`officers/${id}`].photo;

beforeEach(() => {
  store.docs = { "officers/o1": { uid: "ana" }, "officers/o2": { uid: "ana", photo: "https://admin/upload.jpg" }, "officers/o3": { uid: "ben" } };
  store.deleted = [];
  store.saved = [];
});

describe("showsPublicly", () => {
  it("needs both the opt-in and a photo", () => {
    expect(showsPublicly({ publicPhoto: true, hasPhoto: true })).toBe(true);
    expect(showsPublicly({ publicPhoto: true })).toBe(false);
    expect(showsPublicly({ hasPhoto: true })).toBe(false);
    expect(showsPublicly(undefined)).toBe(false);
  });
});

describe("photoChanged", () => {
  it("only consent, photo or a new upload count", () => {
    const at = (ms) => ({ toMillis: () => ms });
    expect(photoChanged({ ...ON, photoAt: at(1) }, { ...ON, photoAt: at(1), mobile: "0917" })).toBe(false);
    expect(photoChanged({ ...ON, photoAt: at(1) }, { ...ON, photoAt: at(2) })).toBe(true);
    expect(photoChanged({ hasPhoto: true }, { hasPhoto: true, publicPhoto: true })).toBe(true);
  });
});

describe("syncPublicPhoto", () => {
  it("puts the opted-in member's photo on their linked cards, never over an admin upload", async () => {
    await syncPublicPhoto(details("ana", ON));
    const url = store.docs["publicPhotos/ana"].url;
    expect(url).toContain("public-photos%2Fana%2F");
    expect([photoOf("o1"), photoOf("o2"), photoOf("o3")]).toEqual([url, "https://admin/upload.jpg", undefined]);
  });

  it("a new upload replaces the old copy and deletes only the old file", async () => {
    store.docs["publicPhotos/ana"] = { url: "https://pub/old", path: "public-photos/ana/1" };
    store.docs["officers/o1"].photo = "https://pub/old";
    await syncPublicPhoto(details("ana", { ...ON, photoAt: 2 }, { ...ON, photoAt: 1 }));
    expect(photoOf("o1")).toBe(store.docs["publicPhotos/ana"].url);
    expect(store.deleted).toEqual(["public-photos/ana/1"]);
  });

  it("withdrawing removes the copy and clears only cards showing it", async () => {
    await syncPublicPhoto(details("ana", ON));
    await syncPublicPhoto(details("ana", { hasPhoto: true, photoShared: true }, ON));
    expect(store.deleted).toContain("public-photos/ana/");
    expect(store.docs["publicPhotos/ana"]).toBeUndefined();
    expect([photoOf("o1"), photoOf("o2")]).toEqual(["DELETE", "https://admin/upload.jpg"]);
  });

  it("ignores saves that don't touch the photo or consent", async () => {
    await syncPublicPhoto(details("ana", { ...ON, mobile: "0917" }, ON));
    expect(store.saved).toEqual([]);
    expect(photoOf("o1")).toBeUndefined();
  });
});

describe("linkPublicPhoto", () => {
  beforeEach(() => { store.docs["publicPhotos/ana"] = { url: "https://pub/ana" }; });

  it("shows the newly linked member's public photo", async () => {
    store.docs["officers/o3"] = { uid: "ana" };
    await linkPublicPhoto(card("o3", { uid: "ben" }, { uid: "ana" }));
    expect(photoOf("o3")).toBe("https://pub/ana");
  });

  it("drops the previous member's copy on relink, keeps an admin upload", async () => {
    store.docs["officers/o1"] = { uid: "ben", photo: "https://pub/ana" };
    await linkPublicPhoto(card("o1", { uid: "ana" }, store.docs["officers/o1"]));
    expect(photoOf("o1")).toBe("DELETE");
    store.docs["officers/o2"] = { uid: "ana", photo: "https://admin/upload.jpg" };
    await linkPublicPhoto(card("o2", { uid: "ben" }, store.docs["officers/o2"]));
    expect(photoOf("o2")).toBe("https://admin/upload.jpg"); // linking never covers an admin upload
  });

  it("ignores saves that keep the same account (its own photo updates)", async () => {
    store.docs["officers/o1"] = { uid: "ana", photo: "x" };
    await linkPublicPhoto(card("o1", { uid: "ana" }, { uid: "ana", photo: "x" }));
    expect(photoOf("o1")).toBe("x");
  });
});

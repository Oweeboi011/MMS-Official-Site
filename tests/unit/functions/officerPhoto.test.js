// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("firebase-functions/v2/firestore", () => ({ onDocumentWritten: (_opts, fn) => fn }));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({ db: {} }));
const { photoPlan } = await import("../../../src/backend/functions/src/triggers/officerPhoto.js");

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

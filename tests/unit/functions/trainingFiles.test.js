// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
vi.mock("firebase-functions/v2/https", () => ({ onCall: (fn) => fn, HttpsError: class extends Error {} }));
vi.mock("firebase-admin/storage", () => ({ getStorage: vi.fn() }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "ts" } }));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({ db: {} }));
const { trainingFileClimb } = await import("../../../src/backend/functions/src/callables/trainingFiles.js");

describe("openTrainingFile path check (ADR 0020)", () => {
  it("takes the climb id from a trainee's private upload path only", () => {
    expect(trainingFileClimb("payment-proofs/train1/u1/1_r.jpg")).toBe("train1");
    expect(trainingFileClimb("medical-cert-uploads/train1/u1/cert.pdf")).toBe("train1");
    expect(trainingFileClimb("gcash-qr/x.png")).toBeNull();
    expect(trainingFileClimb("payment-proofs/train1/../c1/u1/r.jpg")).toBeNull();
    expect(trainingFileClimb("payment-proofs/train1/u1")).toBeNull();
    expect(trainingFileClimb(42)).toBeNull();
  });
});

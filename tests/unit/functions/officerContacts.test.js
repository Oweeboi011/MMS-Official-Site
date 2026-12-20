// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ internal: [] }));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { arrayUnion: vi.fn(), arrayRemove: vi.fn(), serverTimestamp: vi.fn() },
}));
vi.mock("firebase-functions/logger", () => ({ error: vi.fn(), info: vi.fn() }));
vi.mock("../../../src/backend/functions/src/email/sendEmail.js", () => ({ sendEmail: vi.fn() }));
vi.mock("../../../src/backend/functions/src/email/templates.js", () => ({
  tplOfficerStatusUpdate: vi.fn(),
  tplWaitlistPromoted: vi.fn(),
}));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({
  db: {
    doc: () => ({ get: async () => ({ exists: true, data: () => ({ officerEmails: state.internal }) }) }),
  },
}));

const { getOfficerContacts } = await import("../../../src/backend/functions/src/shared/registrationOps.js");

describe("getOfficerContacts", () => {
  it("uses linked public officer uids and preserves legacy/private fallbacks", async () => {
    state.internal = [
      { userId: "unused" },
      { userId: "legacy-fallback" },
      { userId: "private-fallback", email: "private@example.test" },
    ];
    const contacts = await getOfficerContacts("c1", {
      officers: [
        { uid: "linked-uid", name: "Current officer" },
        { userId: "legacy-uid", name: "Legacy officer" },
        { name: "Private-only officer" },
      ],
    });

    expect(contacts.map((contact) => contact.userId)).toEqual([
      "linked-uid",
      "legacy-uid",
      "private-fallback",
    ]);
  });
});

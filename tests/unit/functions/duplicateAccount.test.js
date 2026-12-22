// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ users: {} }));

vi.mock("firebase-functions/v2/https", () => ({
  onCall: (handler) => handler,
  HttpsError: class HttpsError extends Error { constructor(code, message) { super(message); this.code = code; } },
}));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => {
  const docOf = (id) => ({ id, get: (k) => state.users[id]?.[k], data: () => state.users[id] });
  return {
    db: {
      doc: (path) => ({ get: async () => docOf(path.split("/")[1]) }),
      collection: () => ({ select: () => ({ get: async () => ({ docs: Object.keys(state.users).map(docOf) }) }) }),
    },
  };
});

const { checkDuplicateAccount, maskEmail, nameKey } = await import("../../../src/backend/functions/src/callables/duplicateAccount.js");

describe("checkDuplicateAccount", () => {
  beforeEach(() => {
    state.users = {
      me: { name: "Guino Guillermo", email: "pards700@gmail.com" },
      twin: { displayName: "guillermo, guino", email: "guino.other@gmail.com" },
      roster: { name: "Guino Guillermo", email: "no-email+18-000001@metropolitanms.invalid" },
      other: { name: "Ana Cruz", email: "ana@gmail.com" },
    };
  });

  it("returns masked emails of other accounts with the same name, never uids", async () => {
    const res = await checkDuplicateAccount({ auth: { uid: "me", token: {} } });
    expect(res).toEqual({ matches: [{ email: "g•••••r@gmail.com" }, { roster: true }] });
  });

  it("stays quiet for one-word names and signed-out callers", async () => {
    state.users.me.name = "Boyong";
    expect(await checkDuplicateAccount({ auth: { uid: "me", token: {} } })).toEqual({ matches: [] });
    await expect(checkDuplicateAccount({})).rejects.toMatchObject({ code: "unauthenticated" });
  });

  it("masks and keys", () => {
    expect(maskEmail("pards700@gmail.com")).toBe("p•••••0@gmail.com");
    expect(maskEmail("ab@x.org")).toBe("••@x.org");
    expect(nameKey("Peña, José")).toBe("jose pena");
  });
});

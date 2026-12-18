// @vitest-environment node
import { pickPromotions, seatsTaken } from "../../../src/backend/functions/src/shared/waitlist.js";
import { guestOwesFee, regHeadcount } from "../../../src/backend/functions/src/shared/guests.js";
import { getFeeItems } from "../../../src/backend/functions/src/paymentMath.js";

const reg = (id, status, guests = 0, at = 0) => ({ id, status, guests: Array.from({ length: guests }, (_, i) => ({ name: `g${i}` })), createdAt: { toMillis: () => at } });

describe("guests take seats (old app shared/guests.js)", () => {
  it("counts the member plus guests", () => {
    expect(regHeadcount({})).toBe(1);
    expect(seatsTaken([reg("a", "confirmed", 2), reg("b", "waitlisted", 5), reg("c", "pending")])).toBe(4);
  });

  it("promotes parties that fit, passing over one too big", () => {
    const regs = [reg("a", "confirmed", 1), reg("big", "waitlisted", 3, 1), reg("small", "waitlisted", 0, 2)];
    expect(pickPromotions(regs, 4).map((r) => r.id)).toEqual(["small"]);
  });

  it("frees young guests by age and skips excluded and shared fees", () => {
    const climb = { startDate: "2026-12-12" };
    const fee = { label: "Entrance", guestFreeUpToAge: 5 };
    expect(guestOwesFee({ age: 4 }, fee, climb, true)).toBe(false);
    expect(guestOwesFee({ dateOfBirth: "2018-01-01" }, fee, climb, true)).toBe(true);
    expect(guestOwesFee({ excludedFees: ["Entrance"] }, { label: "Entrance" }, climb, true)).toBe(false);
    expect(guestOwesFee({}, { label: "Porter", shareable: true }, climb, true)).toBe(false);
  });

  it("bills guests and drops fees paid directly", () => {
    const climb = { fees: [{ label: "Climb", amount: "500" }, { label: "Tent", amount: "200" }] };
    const items = getFeeItems({ guests: [{ name: "Mia", age: 8 }], selfPaidFees: ["Tent"] }, climb);
    expect(items.map((i) => i.label)).toEqual(["Climb", "Climb"]);
  });

  it("does not grant a child exemption for an impossible birth date", () => {
    const fee = { label: "Entrance", guestFreeUpToAge: 8 };
    expect(guestOwesFee({ dateOfBirth: "2020-02-31", age: 30 }, fee, { startDate: "2026-12-12" }, true)).toBe(true);
  });
});

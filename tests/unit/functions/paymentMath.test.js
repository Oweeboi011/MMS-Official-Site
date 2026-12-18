// @vitest-environment node
import { beforeEach, vi } from "vitest";
// Ported from mms-open-climbs (jest → vitest). Emails on here: tests exercise the send path.
process.env.EMAILS_ENABLED = "true";
// jest config had resetMocks: reset before every test, ahead of the file's own beforeEach.
beforeEach(() => { vi.resetAllMocks(); });
const { getFeeItems, getOutstanding } = await import("../../../src/backend/functions/src/paymentMath.js");


describe("paymentMath with a donation sent with fees", () => {
  const climb = {
    fees: [{ label: "Climb Fee", amount: "1000" }],
    donationDrive: { enabled: true, beneficiary: "Tanglag School" },
  };

  it("adds the pledged donation to what the member owes", () => {
    const reg = { donation: { cashPledge: 300, payWithFees: true } };
    expect(getFeeItems(reg, climb).map((f) => f.label)).toEqual([
      "Climb Fee",
      "Donation — Tanglag School",
    ]);
    expect(getOutstanding(reg, climb)).toBe(1300);
  });

  it("leaves an on-the-day pledge out of the balance", () => {
    const reg = { donation: { cashPledge: 300, payWithFees: false } };
    expect(getOutstanding(reg, climb)).toBe(1000);
  });

});

describe("guest-only fees", () => {
  it.each([false, true])("uses account type instead of stored selection when optional is %s", (optional) => {
    const climb = { fees: [{ label: "Guest fee", amount: "450", isGuestFee: true, optional }] };
    const member = { memberType: "member", feeBreakdown: [{ label: "Guest fee", selected: true }] };
    const guest = { memberType: "joiner", feeBreakdown: [{ label: "Guest fee", selected: false }] };
    expect(getOutstanding(member, climb)).toBe(0);
    expect(getOutstanding(guest, climb)).toBe(450);
  });
});

it("splits a shared fee by registration with centavo-safe remainders", () => {
  const climb = { fees: [{ label: "Porter", amount: "1000", shareable: true }] };
  const priv = { serviceGroups: { Porter: [{ ids: ["a", "b", "c"] }] } };
  expect(getOutstanding({ id: "a" }, climb, priv)).toBeCloseTo(333.34, 3);
  expect(getOutstanding({ id: "b" }, climb, priv)).toBeCloseTo(333.33, 3);
  expect(getOutstanding({ id: "c" }, climb, priv)).toBeCloseTo(333.33, 3);
  expect(getOutstanding({ id: "d" }, climb, priv)).toBe(1000);
});

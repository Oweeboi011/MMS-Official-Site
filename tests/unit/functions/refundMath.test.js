// @vitest-environment node
import { describe, expect, it } from "vitest";
import { refundPatch } from "../../../src/backend/functions/src/refunds.js";

describe("server refund validation", () => {
  it("uses a legacy verified receipt when no itemized history exists", () => {
    const patch = refundPatch(
      { amountPaid: 300, paymentStatus: "verified", payments: [] },
      100,
      "GCash reference",
      "refund-1",
      "Officer",
      "stamp",
    );

    expect(patch.refunds).toEqual([
      { id: "refund-1", amount: 100, refundedAt: "stamp", recordedBy: "Officer", note: "GCash reference" },
    ]);
  });

  it("rejects a refund above verified payments after earlier refunds", () => {
    expect(() => refundPatch(
      {
        payments: [{ amount: 500, status: "verified" }, { amount: 300, status: "submitted" }],
        refunds: [{ amount: 200 }],
      },
      300.01,
      "",
      "refund-2",
      "Officer",
      "stamp",
    )).toThrow(/remaining verified payment/i);
  });

  it("rejects amounts with more than two decimal places", () => {
    expect(() => refundPatch(
      { payments: [{ amount: 100, status: "verified" }] },
      10.001,
      "",
      "refund-3",
      "Officer",
      "stamp",
    )).toThrow(/two decimal places/i);
  });

  it("counts cents without allowing malformed previous refund values to increase the balance", () => {
    const patch = refundPatch(
      {       payments: [{ amount: 10.01, status: "verified" }], refunds: [{ amount: -100 }, { amount: 5 }] },
      5.01,
      "",
      "refund-4",
      "Officer",
      "stamp",
    );

    expect(patch.refunds.at(-1)?.amount).toBeCloseTo(5.01, 2);
  });
});

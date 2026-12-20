// @vitest-environment node
import { describe, expect, it } from "vitest";
import { closeoutFinancials, isCloseoutOverdue, mmsIncomeCollected } from "../../../src/backend/functions/src/shared/closeouts.js";

describe("Open Climb closeout calculations", () => {
  it("reports verified collections, refunds, expenses, surplus and handover", () => {
    expect(closeoutFinancials([
      { payments: [{ amount: 100, status: "verified" }, { amount: 40, status: "submitted" }], refunds: [{ amount: 20 }] },
      { amountPaid: 50, paymentStatus: "verified" },
    ], [{ amount: 80 }, { amount: 0 }])).toEqual({
      verifiedCollections: 150,
      refunds: 20,
      actualExpenses: 80,
      mmsIncome: 0,
      surplus: 50,
      shortfall: 0,
      handoverAmount: 50,
    });
  });

  it("allocates only verified net receipts to MMS income proportionally across fee lines", () => {
    const climb = { fees: [
      { label: "Registration", amount: "100", mmsIncome: true },
      { label: "Permit", amount: "100" },
    ] };
    expect(mmsIncomeCollected({
      payments: [{ amount: 100, status: "verified" }, { amount: 50, status: "submitted" }],
      refunds: [{ amount: 20 }],
    }, climb)).toBe(40);
    expect(mmsIncomeCollected({
      payments: [{ amount: 300, status: "verified" }],
      refunds: [],
    }, climb)).toBe(100);
  });

  it("subtracts collected MMS income before calculating the ExeCom handover", () => {
    expect(closeoutFinancials(
      [{ payments: [{ amount: 100, status: "verified" }], refunds: [{ amount: 5 }] }],
      [{ amount: 25 }],
      50,
    )).toMatchObject({
      mmsIncome: 50,
      surplus: 20,
      shortfall: 0,
      handoverAmount: 20,
    });
  });

  it("reports a shortfall without a negative handover", () => {
    expect(closeoutFinancials(
      [{ payments: [{ amount: 100, status: "verified" }], refunds: [] }],
      [{ amount: 120 }],
    )).toMatchObject({ surplus: 0, shortfall: 20, handoverAmount: 0 });
  });

  it("becomes overdue only after the deadline and stops after filing", () => {
    const now = 2_000_000;
    expect(isCloseoutOverdue({ status: "missing", dueAt: now - 1 }, now)).toBe(true);
    expect(isCloseoutOverdue({ status: "draft", dueAt: now }, now)).toBe(false);
    expect(isCloseoutOverdue({ status: "submitted", dueAt: now - 1 }, now)).toBe(false);
  });
});

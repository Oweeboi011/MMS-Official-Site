import { isPaymentReminderDay, isThankYouDue, nextMeetingText, officerSummary, paymentReminder, upcomingReminder } from "../../../src/backend/functions/src/scheduled/reminderMessages.js";

const NOW = Date.UTC(2026, 10, 10, 1);
const ts = (ms) => ({ toDate: () => new Date(ms) });
const DAY = 86400000;
const fees = [{ label: "Guide fee", amount: "500" }];

describe("daily reminder messages", () => {
  it("nudges unpaid registrants and stays quiet once paid", () => {
    const reg = { id: "r1", userId: "u1", climbTitle: "Tarak Ridge", paymentStatus: "unpaid", payments: [] };
    expect(paymentReminder(reg, { fees })).toMatchObject({
      id: "payment_r1", type: "payment_reminder", title: "Payment still pending",
      message: "Don't forget to submit your GCash payment proof for Tarak Ridge.",
    });

    expect(paymentReminder({ ...reg, paymentStatus: "verified", amountPaid: 500 }, { fees })).toBeNull();
  });

  it("stays quiet when there is no fee to pay, though registrations start as unpaid", () => {
    const reg = { id: "r1", userId: "u1", paymentStatus: "unpaid", payments: [] };
    expect(paymentReminder(reg, {})).toBeNull();
    expect(paymentReminder(reg, { fees: [{ label: "Entrance", amount: "TBA" }] })).toBeNull();
    expect(officerSummary({ title: "Free", officers: ["o1"], endDate: ts(NOW + DAY) }, [reg], NOW)).toBeNull();
  });

  it("never asks an officer or speaker with nothing to pay", () => {
    const climb = { type: "training", title: "BMCM", officers: [{ role: "Lead", uid: "o1" }], fees: [{ label: "Registration", amount: "4500", traineesOnly: true }, { label: "Entrance", amount: "190" }] };
    const reg = { id: "s", userId: "s1", climbId: "c1", status: "confirmed", paymentStatus: "unpaid", staffRole: "speaker" };
    expect(paymentReminder(reg, climb)).toBeNull();
    expect(officerSummary(climb, [reg], NOW)).toBeNull();
    expect(paymentReminder({ ...reg, staffRole: "officer" }, climb)).toMatchObject({ title: "Payment still pending" });
  });

  it("does not chase a participant who paid their shared-service share", () => {
    const reg = { id: "a", userId: "u1", paymentStatus: "verified", payments: [{ amount: 333.34, status: "verified" }] };
    const climb = { fees: [{ label: "Porter", amount: "1000", shareable: true }] };
    const priv = { serviceGroups: { Porter: [{ ids: ["a", "b", "c"] }] } };
    expect(paymentReminder(reg, climb, priv)).toBeNull();
  });

  it("reminds confirmed joiners 7/5/3/1 days out, with the next meeting and unpaid note", () => {
    const climb = { title: "Pulag", fees, dateLabel: "Dec 5-7", startDate: ts(NOW + 3 * DAY - 1000) };
    const priv = { preClimbMeetings: [{ date: "2026-11-01" }, { date: "2026-11-12", time: "7 PM", location: "Online" }] };
    const reg = { id: "r1", userId: "u1", climbId: "c1", status: "confirmed", paymentStatus: "unpaid" };
    const n = upcomingReminder(reg, climb, priv, NOW);
    expect(n).toMatchObject({ id: "upcoming3_r1", title: "Your climb is in 3 days", link: "/climbs/c1" });
    expect(n.message).toContain("Pre-climb meeting: November 12 at 7 PM — Online.");
    expect(n.message).toContain("You haven't submitted payment yet");
    expect(upcomingReminder({ ...reg, status: "pending" }, climb, priv, NOW)).toBeNull();
    expect(upcomingReminder(reg, { ...climb, startDate: ts(NOW + 4 * DAY - 1000) }, priv, NOW)).toBeNull();
    expect(nextMeetingText({ preClimbMeetings: [{ date: "2026-11-01" }] }, NOW)).toBe("");
  });

  it("summarises outstanding items for officers", () => {
    const climb = { title: "Pulag", fees, officers: ["o1"], startDate: ts(NOW + 10 * DAY), endDate: ts(NOW + 11 * DAY) };
    const regs = [{ paymentStatus: "unpaid" }, { paymentStatus: "rejected" }, { paymentStatus: "verified" }];
    expect(officerSummary(climb, regs, NOW)).toEqual({ unpaidCount: 2, missingDocsCount: 0, message: "Pulag: 2 unpaid/rejected registrants." });
    expect(officerSummary(climb, [{ paymentStatus: "verified" }], NOW)).toBeNull();
    expect(officerSummary({ ...climb, officers: [] }, regs, NOW)).toBeNull();
  });

  it("sends thank-yous once, a grace period after the climb ends", () => {
    const ended = { endDate: ts(NOW - 3 * DAY) };
    expect(isThankYouDue(ended, NOW)).toBe(true);
    expect(isThankYouDue({ ...ended, thankYouSentAt: ts(NOW) }, NOW)).toBe(false);
    expect(isThankYouDue({ endDate: ts(NOW - 1000) }, NOW)).toBe(false);
    expect(isThankYouDue({ endDate: ts(NOW - 29 * DAY) }, NOW)).toBe(true);
    expect(isThankYouDue({ endDate: ts(NOW - 31 * DAY) }, NOW)).toBe(false);
  });

  it("asks for a balance daily before the climb and on Mondays (Manila) after it", () => {
    const upcoming = { status: "open", endDate: ts(NOW + 5 * DAY) };
    const over = { status: "completed", endDate: ts(NOW - 200 * DAY) };
    const postponed = { status: "open", cancellationStatus: "postponed", endDate: ts(NOW - 9 * DAY) };
    const week = Array.from({ length: 7 }, (_, i) => NOW + i * DAY); // from Tue 2026-11-10, 09:00 Manila
    expect(week.slice(0, 5).every((t) => isPaymentReminderDay(upcoming, t))).toBe(true);
    expect(week.every((t) => isPaymentReminderDay(postponed, t))).toBe(true);
    expect(week.filter((t) => isPaymentReminderDay(over, t))).toEqual([Date.UTC(2026, 10, 16, 1)]);
  });
});

// @vitest-environment node
import { describe, expect, it } from "vitest";
import { memberStats } from "../../../src/backend/functions/src/scheduled/memberStats.js";

const now = Date.UTC(2026, 11, 22);
const day = 86400000;
const at = (ms) => ({ toDate: () => new Date(ms) });

describe("memberStats", () => {
  it("counts members, batches and members active in the last 12 months", () => {
    const users = [
      { id: "ana", memberNo: "18-000001", memberSince: 2018 },
      { id: "ben", membershipStage: "full", memberSince: 2018 },
      { id: "cy", memberNo: "22-000002", memberSince: 2022 },
      { id: "guest" },
    ];
    const climbs = [{ id: "recent", startDate: at(now - 30 * day) }, { id: "old", startDate: at(now - 400 * day) }, { id: "x", status: "cancelled", startDate: at(now - 5 * day) }];
    const regs = [
      { userId: "ana", climbId: "recent", status: "confirmed" },
      { userId: "cy", climbId: "old", status: "confirmed" },
      { userId: "guest", climbId: "recent", status: "confirmed" },
      { userId: "ben", climbId: "x", status: "confirmed" },
    ];
    const participants = [{ uid: "ben", eventId: "2026-06-01-bmcm", attended: true }];
    expect(memberStats({ users, regs, climbs, participants }, now)).toEqual({ members: 3, activeMembers: 2, batches: 2 });
  });
});

// @vitest-environment node
import { climbAnnouncement, climbWentPublic, merchAnnouncement, merchWentPublic } from "../../../src/backend/functions/src/shared/autoAnnounce.js";

describe("auto announcements (ADR 0018)", () => {
  it("posts when a climb is first listed, not on later edits", () => {
    expect(climbWentPublic(undefined, { status: "open" })).toBe(true);
    expect(climbWentPublic({ status: "draft" }, { status: "open" })).toBe(true);
    expect(climbWentPublic({ status: "open" }, { status: "closed" })).toBe(false);
    expect(climbWentPublic({ status: "draft" }, { status: "draft" })).toBe(false);
  });

  it("writes the climb's date, place and link", () => {
    const a = climbAnnouncement("c1", { title: "Mt. Pulag", location: "Benguet", startDate: new Date("2027-01-09T00:00:00+08:00") });
    expect(a).toMatchObject({ title: "New climb: Mt. Pulag", category: "Climbs", link: "/climbs/c1", published: true });
    expect(a.summary).toMatch(/^\*\*Sat, Jan 9 · Benguet\.\*\*/);
  });

  it("posts merch once it is published, with price and deadline", () => {
    expect(merchWentPublic({ published: false }, { published: true })).toBe(true);
    expect(merchWentPublic({ published: true }, { published: true })).toBe(false);
    const a = merchAnnouncement("m1", { title: "Climb shirt", price: 450, orderDeadline: { toDate: () => new Date("2026-12-20T00:00:00+08:00") } });
    expect(a).toMatchObject({ title: "New merch: Climb shirt", category: "Organization", link: "/merch/m1" });
    expect(a.summary).toContain("₱450");
    expect(a.summary).toContain("Order by Sun, Dec 20");
  });
});

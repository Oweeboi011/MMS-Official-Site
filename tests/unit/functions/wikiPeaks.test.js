import { describe, expect, it, vi } from "vitest";
import { parsePeaks, peakId, rankedPeaks } from "../../../src/backend/functions/src/shared/wikiPeaks.js";

const row = (name, cells) => `|-\n! scope="row" colspan="2" data-sort-value="x" | ${name}\n${cells.map((c) => "| " + c).join("\n")}`;
const wikitext = [
  '{| class="toccolours"\n|-\n| legend\n|}',
  '{| class="wikitable sortable"',
  row("[[Mount Apo]]", ['style="text-align:right;border-left:0;" | ‡', 'style="text-align:right;" | {{cvt|2954|m|disp=br()}}<ref name=a>{{cite web|title=x}}</ref>', "{{cvt|2954|m}}", "[[Davao del Sur]],<br />[[Cotabato]]", "[[Range]]", "{{coord|6.98|N|125.27|E|name=Mount Apo}}", "notes"]),
  row("[[Mount Ragang]]<small>(Piapayungan)</small>", ["{{cvt|2,894|m|disp=br()}}", "<!-- prominence -->", "[[Lanao del Sur]]", "<!-- range -->", "", ""]),
  row("[[Mount Agad-Agad]]", ["<!-- elevation -->", "", "[[Lanao del Norte]]", "", "{{coord|8.1|N|124.2|E}}", ""]),
  row("[[Sharp Peak (Benguet)|Sharp Peak]]", ["{{cvt|1500|m}}", "", "[[Benguet]]", "", "", ""]),
  row("[[Sharp Peak (Rizal)|Sharp Peak]]", ["{{cvt|1400|m}}", "", "[[Rizal]]", "", "", ""]),
  "|}",
].join("\n");

describe("Wikipedia peaks", () => {
  it("reads name, elevation, provinces and coordinates, skipping rows without an elevation", () => {
    expect(parsePeaks(wikitext)).toEqual([
      { name: "Mt. Apo", elevationM: 2954, provinces: "Davao del Sur, Cotabato", lat: 6.98, lng: 125.27 },
      { name: "Mt. Ragang (Piapayungan)", elevationM: 2894, provinces: "Lanao del Sur" },
      { name: "Sharp Peak", elevationM: 1500, provinces: "Benguet" },
      { name: "Sharp Peak", elevationM: 1400, provinces: "Rizal" },
    ]);
  });

  it("ranks by elevation with unique ids, same names told apart by province", () => {
    const top = rankedPeaks(parsePeaks(wikitext), 3);
    expect(top.map((p) => [p.rank, p.id])).toEqual([[1, "apo"], [2, "ragang-piapayungan"], [3, "sharp-peak"]]);
    expect(rankedPeaks(parsePeaks(wikitext)).map((p) => p.id).slice(2)).toEqual(["sharp-peak", "sharp-peak-rizal"]);
    expect(peakId("Mt. Kanlaon")).toBe("kanlaon");
  });

  it("finds nothing in a page without the table", () => {
    expect(parsePeaks("no tables here")).toEqual([]);
  });
});

vi.mock("firebase-functions/v2/scheduler", () => ({ onSchedule: (_opts, fn) => fn }));
vi.mock("../../../src/backend/functions/src/shared/admin.js", () => ({ db: {} }));
const { refreshMountainsFrom } = await import("../../../src/backend/functions/src/scheduled/mountains.js");

function fakeFirestore(existingIds) {
  const writes = [];
  return {
    writes,
    collection: () => ({ select: () => ({ get: async () => ({ docs: existingIds.map((id) => ({ id, ref: { path: `mountains/${id}` } })) }) }) }),
    doc: (path) => ({ path }),
    batch: () => ({
      set: (ref, data, opts) => writes.push(["set", ref.path, data, opts]),
      update: (ref, data) => writes.push(["update", ref.path, data]),
      commit: async () => undefined,
    }),
  };
}

describe("refreshMountainsFrom", () => {
  const big = ['{| class="wikitable"', ...Array.from({ length: 160 }, (_, i) => row(`[[Mount Peak${i}]]`, [`{{cvt|${3000 - i}|m}}`, "", "[[Benguet]]", "", "", ""])), "|}"].join("\n");

  it("merges Wikipedia facts only, and unranks peaks that left the top", async () => {
    const fs = fakeFirestore(["peak0", "gone"]);
    expect(await refreshMountainsFrom(fs, big, "NOW")).toEqual({ parsed: 160, saved: 160 });
    expect(fs.writes[0]).toEqual(["set", "mountains/peak0", { rank: 1, name: "Mt. Peak0", elevationM: 3000, provinces: "Benguet", source: "wikipedia", refreshedAt: "NOW" }, { merge: true }]);
    expect(fs.writes.filter((w) => w[0] === "update").map((w) => w[1])).toEqual(["mountains/gone"]);
  });

  it("keeps last week's list when the page no longer parses", async () => {
    const fs = fakeFirestore([]);
    await expect(refreshMountainsFrom(fs, wikitext, "NOW")).rejects.toThrow("only 4 peaks parsed");
    expect(fs.writes).toEqual([]);
  });
});

// Parses Wikipedia's "List of mountains in the Philippines" wikitext into peaks (CC BY-SA). Pure, so it is unit tested.
// Rows look like: ! scope="row" … | [[Mount Abao]] / | {{cvt|2662|m…}} / | prominence / | [[Ifugao]] / | range / | {{coord|16.8|N|120.9|E…}}

// Drops every open…close span (refs, comments, templates); string scanning, no backtracking.
function dropSpans(s, open, close) {
  let out = "";
  let i = 0;
  for (;;) {
    const a = s.indexOf(open, i);
    if (a < 0) return out + s.slice(i);
    const b = s.indexOf(close, a + open.length);
    out += s.slice(i, a);
    if (b < 0) return out;
    i = b + close.length;
  }
}

function stripRefs(s) {
  return dropSpans(s, "<!--", "-->").split("<ref").map((part, i) => {
    if (i === 0) return part;
    const end = part.indexOf(">");
    if (end < 0) return "";
    if (part[end - 1] === "/") return part.slice(end + 1); // <ref name=x />
    const close = part.indexOf("</ref>", end);
    return close < 0 ? "" : part.slice(close + 6);
  }).join("");
}

// [[Target|Shown]] -> Shown, [[Target]] -> Target.
function linkText(s) {
  return s.split("[[").map((part, i) => {
    if (i === 0) return part;
    const end = part.indexOf("]]");
    if (end < 0) return part;
    const inner = part.slice(0, end);
    return inner.slice(inner.lastIndexOf("|") + 1) + part.slice(end + 2);
  }).join("");
}

const plain = (s) => dropSpans(dropSpans(linkText(stripRefs(s)), "{{", "}}"), "<", ">")
  .replaceAll("&nbsp;", " ").replaceAll("''", "").split(/\s+/).join(" ").trim();

const SUFFIXES = [" (mountain)", " (volcano)", " (Philippines)"];
// "Mount Abao" -> "Mt. Abao", like the site's other mountain names.
function shortName(name) {
  let n = name.startsWith("Mount ") ? `Mt. ${name.slice(6)}` : name;
  for (const s of SUFFIXES) if (n.endsWith(s)) n = n.slice(0, -s.length);
  return n;
}

const ATTR = /^[a-z-]+="[^"]*"$/i;
// A cell's attributes (key="value" …) come before a single "|": keep what follows it.
function cellBody(line) {
  const body = line.slice(1);
  const bar = body.indexOf("|");
  if (bar < 0 || body[bar + 1] === "|") return body.trim();
  const head = body.slice(0, bar).trim();
  return head.split(" ").filter(Boolean).every((a) => ATTR.test(a)) ? body.slice(bar + 1).trim() : body.trim();
}

const cellsOf = (block) => block.split("\n").filter((l) => /^[!|]/.test(l) && !l.startsWith("|-") && !l.startsWith("|}")).map(cellBody);

function templateArgs(cell, name) {
  const at = cell.toLowerCase().indexOf(`{{${name}|`);
  if (at < 0) return null;
  const end = cell.indexOf("}}", at);
  return cell.slice(at + name.length + 3, end < 0 ? undefined : end).split("|");
}

function coordOf(cell) {
  const a = templateArgs(cell, "coord");
  if (!a || a[1] !== "N" || a[3] !== "E") return null;
  const lat = Number(a[0]);
  const lng = Number(a[2]);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

function metres(cell) {
  const a = templateArgs(cell, "cvt");
  return a && a[1] === "m" ? Math.round(Number(a[0].replaceAll(",", ""))) : Number.NaN;
}

const provincesOf = (cell) => plain(cell.replaceAll("<br />", ", ").replaceAll("<br/>", ", ").replaceAll("<br>", ", "))
  .split(",").map((p) => p.trim()).filter(Boolean).join(", ");

const nameOf = (cell) => shortName(plain(cell.replaceAll("<small>", " (").replaceAll("</small>", ")")).replaceAll("((", "(").replaceAll("))", ")"));

export function parsePeaks(wikitext) {
  const start = wikitext.indexOf('{| class="wikitable');
  if (start < 0) return [];
  const table = wikitext.slice(start, wikitext.indexOf("\n|}", start));
  const peaks = [];
  for (const block of table.split("\n|-").slice(1)) {
    const cells = cellsOf(block);
    if (cells.length < 5 || !cells[0].includes("[[")) continue;
    // Highlighted rows add a symbol cell after the name, so find the elevation instead of counting.
    const e = [1, 2, 3].find((i) => metres(cells[i] ?? "") > 0);
    const name = e === undefined ? "" : nameOf(cells[0]);
    if (!name) continue;
    peaks.push({ name, elevationM: metres(cells[e]), provinces: provincesOf(cells[e + 2] ?? ""), ...(coordOf(cells[e + 4] ?? "") ?? {}) });
  }
  return peaks;
}

// Doc id from the name: stable across refreshes, safe as a Firestore id.
export const peakId = (name) => name.toLowerCase().replace(/^mt\. ?/, "").split(/[^a-z0-9]+/).filter(Boolean).join("-");

// Top `limit` peaks by elevation, each with a unique id (same-named peaks get their first province added).
export function rankedPeaks(peaks, limit = 200) {
  const seen = new Set();
  return [...peaks].sort((a, b) => b.elevationM - a.elevationM).slice(0, limit).map((p, i) => {
    let id = peakId(p.name);
    if (seen.has(id)) id = `${id}-${peakId(p.provinces.split(/[,/]/)[0] || String(i))}`;
    seen.add(id);
    return { id, rank: i + 1, ...p };
  });
}

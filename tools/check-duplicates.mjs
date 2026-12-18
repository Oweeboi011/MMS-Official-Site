import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { duplicateReport, isScannedFile } from "./duplicateReport.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const scope = ["src/frontend", "src/backend/functions/src", "tools", "scripts", "tests"];
// eslint-disable-next-line sonarjs/no-os-command-from-path -- Git is a required developer tool.
const files = (args) => execFileSync("git", ["ls-files", "-z", ...args, "--", ...scope], {
  cwd: root, encoding: "utf8",
}).split("\0").filter(Boolean);

const deleted = new Set(files(["--deleted"]));
const paths = [...new Set(files(["--cached", "--others", "--exclude-standard"]))]
  .filter((path) => !deleted.has(path) && isScannedFile(path)).sort();
const { duplicateLines, totalLines, ranges } = duplicateReport(paths.map((path) => ({
  path, source: readFileSync(join(root, path), "utf8"),
})));

const limit = 1.3;
if (!totalLines) throw new Error("Duplicate check found no source lines.");
const percent = 100 * duplicateLines / totalLines;
console.info(`Duplication: ${percent.toFixed(2)}% (${duplicateLines}/${totalLines} lines; limit ${limit}%).`);
if (percent > limit) {
  for (const { path, start, end } of ranges) console.error(`${path}:${start}-${end}`);
  process.exitCode = 1;
}

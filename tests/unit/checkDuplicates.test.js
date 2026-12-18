// @vitest-environment node
import { describe, expect, it } from "vitest";
import { duplicateReport } from "../../tools/duplicateReport.mjs";

const snippet = Array.from({ length: 10 }, (_, i) =>
  `const value${i} = format(input[${i}], ${i});`).join("\n");

describe("duplicateReport", () => {
  it("finds copied TypeScript and JSX across files despite layout and comments", () => {
    const render = `${snippet}\nconst view = <section>{value0}</section>;`;
    const report = duplicateReport([
      { path: "one.tsx", source: render },
      { path: "two.tsx", source: `/** copy */\n${render.replaceAll(" = ", "=")}` },
      { path: "unique.ts", source: "export const unrelated = true;" },
    ]);

    expect(report).toMatchObject({
      duplicateLines: 11,
      ranges: [{ path: "two.tsx", start: 2, end: 12 }],
    });
  });

  it("does not mistake overlapping windows for two copies", () => {
    const source = `${"x();\n".repeat(16)}export const end = true;`;
    expect(duplicateReport([{ path: "one.js", source }]).duplicateLines).toBe(0);
  });

  it("finds nonoverlapping copies in one file", () => {
    const source = `${snippet}\nconst unrelated = "separator";\n${snippet}`;
    expect(duplicateReport([{ path: "one.mjs", source }]).duplicateLines).toBe(10);
  });

  it("checks duplicate CSS", () => {
    const source = Array.from({ length: 10 }, (_, i) => `.rule-${i}{color:var(--ink-${i});}`).join("\n");
    const files = [{ path: "one.css", source }, { path: "two.css", source }];
    expect(duplicateReport(files).duplicateLines).toBe(10);
  });
});

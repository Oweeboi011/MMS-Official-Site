import { extname } from "node:path";
import { TokenType, tokenize } from "@csstools/css-tokenizer";
import ts from "typescript";

const MIN_TOKENS = 60;
const formats = new Map([
  [".js", "js"], [".mjs", "js"], [".ts", "ts"], [".tsx", "ts"], [".css", "css"], [".json", "json"],
]);

export function isScannedFile(path) {
  return formats.has(extname(path)) && !path.startsWith("src/frontend/data/");
}

function scriptTokens(path, source) {
  const tree = ts.createSourceFile(path, source, ts.ScriptTarget.Latest);
  const tokens = [];
  function visit(node) {
    if (ts.isJSDoc(node)) return;
    if (node.kind <= ts.SyntaxKind.LastToken) {
      const start = node.getStart(tree);
      if (start < node.end) tokens.push([node.getText(tree), start, node.end]);
    } else {
      for (const child of node.getChildren(tree)) visit(child);
    }
  }
  visit(tree);
  return tokens;
}

function cssTokens(source) {
  return tokenize({ css: source }).flatMap(([type, text, start, end]) =>
    [TokenType.Whitespace, TokenType.Comment, TokenType.EOF].includes(type) ? [] : [[text, start, end + 1]],
  );
}

function scanFile({ path, source }) {
  const format = formats.get(extname(path));
  const tree = ts.createSourceFile("positions.txt", source, ts.ScriptTarget.Latest);
  const lineAt = (offset) => tree.getLineAndCharacterOfPosition(offset).line + 1;
  const raw = format === "css" ? cssTokens(source) : scriptTokens(path, source);
  const tokens = raw.map(([text, start, end]) => ({ text, start: lineAt(start), end: lineAt(end - 1) }));
  return { path, format, tokens, lines: source.trimEnd() ? lineAt(source.trimEnd().length - 1) : 0 };
}

function collectWindows(files) {
  const tokenIds = new Map();
  const windows = new Map();
  for (const file of files) {
    const ids = file.tokens.map(({ text }) => {
      if (!tokenIds.has(text)) tokenIds.set(text, tokenIds.size);
      return tokenIds.get(text);
    });
    for (let start = 0; start + MIN_TOKENS <= ids.length; start++) {
      const key = `${file.format}:${ids.slice(start, start + MIN_TOKENS).join(",")}`;
      const position = { file, start };
      const earlier = windows.get(key);
      if (!earlier) windows.set(key, position);
      else if (Array.isArray(earlier)) earlier.push(position);
      else windows.set(key, [earlier, position]);
    }
  }
  return windows;
}

function markCopies(windows) {
  const flagged = new Map();
  for (const group of windows.values()) {
    if (!Array.isArray(group)) continue;
    const first = group[0];
    for (const { file, start } of group) {
      if (file === first.file && start - first.start < MIN_TOKENS) continue;
      if (!flagged.has(file)) flagged.set(file, new Set());
      const lines = flagged.get(file);
      for (let line = file.tokens[start].start; line <= file.tokens[start + MIN_TOKENS - 1].end; line++) lines.add(line);
    }
  }
  return flagged;
}

function coalesce(path, lines) {
  const ranges = [];
  for (const line of [...lines].sort((a, b) => a - b)) {
    const last = ranges.at(-1);
    if (last?.end === line - 1) last.end = line;
    else ranges.push({ path, start: line, end: line });
  }
  return ranges;
}

export function duplicateReport(sources) {
  const files = sources.filter(({ path }) => isScannedFile(path)).map(scanFile);
  const flagged = markCopies(collectWindows(files));
  const ranges = files.flatMap((file) => flagged.has(file) ? coalesce(file.path, flagged.get(file)) : []);
  const duplicateLines = ranges.reduce((sum, { start, end }) => sum + end - start + 1, 0);
  const totalLines = files.reduce((sum, { lines }) => sum + lines, 0);
  return { duplicateLines, totalLines, ranges };
}

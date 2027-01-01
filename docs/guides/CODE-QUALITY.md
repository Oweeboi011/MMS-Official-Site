# Code quality

> - **Purpose:** The automatic checks every change must pass.
> - **For:** Developers · Owner (accounts, billing)
> - **In short:** Before anything goes live, tools check for leaked keys, bugs, unused code, accessibility and page size. This lists each check and how to run it.

**Minimum viable harness:** one hook (~2 s), one command (`npm run check`, ~15 s), Quality Gates repeats it. No step unless it catches something real. Why these tools: [ADR 0003](../adr/0003-QUALITY-HARNESS.md).

```mermaid
flowchart LR
  C[git commit] -->|pre-commit ~2 s| H[gitleaks + eslint, staged]
  C -->|commit-msg| M[sign-off, ≤72 chars,<br/>no AI co-author]
  L[before push] -->|npm run check ~15 s| K[all blocking gates]
  QG[Quality Gates: PR/push development, main] --> K --> A[audit] --> B[build + perf] --> E[e2e + security rules]
  D[deploy: development → preview,<br/>main → production] --> K --> B --> W[wrangler] --> P[prod parity]
```

## Gates

| Priority | Concern | Tool | Config | Blocks |
|----------|---------|------|--------|--------|
| High | Secrets | gitleaks (`tools/secrets.mjs`) | `.config/gitleaks.toml` | ✅ hook, check, Quality Gates |
| High | Bad patterns, dead logic | eslint + sonarjs | `eslint.config.js` | ✅ |
| High | Banned API / forbidden imports | eslint | `eslint.config.js` | ✅ |
| High | Cyclomatic ≤ 12, cognitive ≤ 15 | eslint | `eslint.config.js` | ✅ |
| High | Accessibility patterns in JSX (alt text, roles, keyboard handlers) | eslint-plugin-jsx-a11y | `eslint.config.js` (3 rules off: they crash on our minimatch 11 override; axe e2e covers them) | ✅ |
| High | Cycles, layers, orphans, dev deps in src | dependency-cruiser | `.config/dependency-cruiser.cjs` | ✅ |
| High | Dead code, exports, types (models), deps | knip | `.config/knip.json` | ✅ |
| High | Duplicate lines > 1.3%; matches require at least 60 tokens | `npm run check:dupes` | `tools/check-duplicates.mjs` | ✅ |
| High | Docs: relative links and #anchors resolve, every doc opens with its About block | `npm run check:docs` | `tools/check-docs.mjs` | ✅ |
| High | Vulnerable packages (high+), site + backend | `npm audit` | — | ✅ Quality Gates |
| High | Build guards: types, bundle + image budgets, prod parity | tsc, `tests/performance`, `scripts/prod-parity.mjs` | — | ✅ build/deploy |
| High | Reuse, SOLID, long comments | `/code-review` | `.claude/CLAUDE.md` | review |
| Low | Style, naming, `no-console` | eslint | — | warn |
| Low | Formatting | `.editorconfig` | — | editor |

The duplication check scans JS, TS, TSX, CSS and JSON in the frontend, function source, tools, scripts and tests. It skips ignored files and `src/frontend/data`, reports redundant copies (not the first occurrence), and counts overlapping duplicate lines once. Generated `src/frontend/data/{credits,topMountains}.ts` are also excluded from lint. See [ADR 0022](../adr/0022-NODE-DUPLICATION-GATE.md).

## Tests

| Kind | Folder | Tool | Covers |
|------|--------|------|--------|
| Unit | `tests/unit` | vitest, node env (a file needing a DOM opts in with `// @vitest-environment jsdom`) | sitemap, data invariants, helpers, backend budget logic; `tests/unit/functions` = Open Climbs functions (mocked Firebase) |
| Component | `tests/component` | vitest + Testing Library | ContentBlocks, Gallery, Nav |
| Integration | `tests/integration` | vitest + Testing Library | every route, redirects, page flows |
| Security rules | `tests/integration/rules.emulator.mjs` | Firebase emulators (Java), `npm run test:rules` | Firestore + Storage rules: money, roster, private files; Quality Gates only |
| Signed-in e2e | `tests/e2e/signedin.spec.ts` | Playwright on the Vite dev server + Auth and Firestore emulators (Java), `npm run test:e2e:signedin` | Real sign-in as an officer and as a plain member; every `/account` and `/admin` page as an admin on phone and desktop (`signedin-pages.spec.ts`: axe, sideways scroll, tap targets, h1); the tracker with axe incl. colour contrast (jsdom cannot see contrast); Quality Gates job **Signed-in E2E** (not required yet) |
| Parity | `tests/parity`, `scripts/prod-parity.mjs` | vitest todos, node | Open Climbs feature gaps; live = local build |
| E2E | `tests/e2e` | Playwright (Chromium) | smoke on the real build; axe WCAG 2.1 AA on every static route in `App.tsx` plus the sitemap (`tests/e2e/routes.ts`), light (`a11y.spec.ts`) and dark (`a11y-dark.spec.ts`) |
| Visual comparison | `tests/e2e/visual.spec.ts`, `visual-signedin.spec.ts` | Playwright, `npm run test:visual`, `test:visual:signedin` (emulators, Java); PRs only | Six signed-out pages, plus the task tracker, User accounts and Gear as an admin with fixed records, light and dark, phone and desktop: the PR's build against its base branch, both built in the run (no stored pictures). A change gives a warning and the `visual-differences` artifact, not a failure. |
| Colours | `src/frontend/styles/01-base.css` (tokens; `global.css` imports the numbered files in order, each ≤ 250 lines) | tokens | Never hard-code white or the brand colours: surfaces use `--surface`, text uses `--ink` and `--muted`, brand colours used as text use `--navy-ink`, `--red-ink`, `--green-ink`, dark fills with white text use `--ink-solid`, focus rings and focus borders use `--focus`, stronger borders use `--line-strong` and `--line-hover`, a section accent used as text goes through `accentVars` (`lib/accent.ts`). Dark theme = overrides in one `prefers-color-scheme: dark` block |
| Performance | `tests/performance` | node | initial JS ≤ 120 KB gz, largest on-demand file ≤ 80 KB gz (per file, not total: owner decision 2026-11-09), CSS ≤ 21 KB gz (raised 2026-12-02), images ≤ 1.2 MB / 15 MB |

Lowest level that catches the bug. E2E stays a short smoke suite.

## AI agent harness

No AI agents in the product. Claude Code (dev) bound by `.claude/CLAUDE.md` (rules + done gate), `.claude/settings.json` (denies `--no-verify`, force push), `commit-msg` hook.

## Not included (on purpose)

Prettier (churn; `.editorconfig` enough) · coverage thresholds (reward line-counting) · spellcheckers · Husky (plain `.githooks/`) · e2e in `check` (slow; Quality Gates + UI changes). Harness > ~30 s → move steps to Quality Gates, don't add tools.

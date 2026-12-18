# ADR 0022 - Run duplicate-code checks in Node.js

> - **Purpose:** Record the proposed replacement for the native duplicate-code checker.
> - **For:** Developers
> - **In short:** Keep checking for copied code locally and in CI without a separate executable.

- **Status:** Proposed
- **Date:** 2026-12-18
- **Deciders:** Repository maintainer

## Context

The native duplicate checker cannot launch on the managed Windows development machine. Dropping cross-file duplicate detection would weaken the quality gate.

## Decision

Keep `npm run check:dupes` as a blocking local and CI check. Use the existing TypeScript parser and a CSS tokenizer in Node.js to find exact matches of at least 60 tokens. Count each redundant line once, not the first copy. Keep the 1.3% limit and scan the existing source, tool, script and test directories, excluding ignored files and frontend data.

## Consequences

The check no longer requires a native checker or a service account. Tokenization and line accounting differ from the previous tool; the percentages are not directly comparable. The detector covers the languages currently found in these directories rather than automatically accepting new file types.

## Alternatives

Run the previous tool on an approved Linux machine, or ask IT to allow the Windows executable. Neither removes the native dependency from the project.

## Related

- [ADR 0003: Quality harness](0003-QUALITY-HARNESS.md)
- [Code quality gates](../guides/CODE-QUALITY.md#gates)

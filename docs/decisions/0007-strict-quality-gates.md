# 7. Strict, automated quality gates

- Status: accepted
- Date: 2026-12-23

## Context

The project should stay easy to change with confidence, with as little manual checking as
possible.

## Decision

- TypeScript with every strict option, including `exactOptionalPropertyTypes` and
  `noUncheckedIndexedAccess`.
- 100% line and function coverage, enforced by the test runner.
- Lint, format, spelling and type checks on every commit through Lefthook; tests before push.
- CI runs everything again, plus browser tests in five setups, accessibility scans, Lighthouse
  budgets, size budgets, CodeQL, dependency review, workflow linting and secret scanning. One
  summary job is the required check.
- Conventional Commits drive versioning and the changelog through release-please.
- Renovate updates dependencies weekly; Actions are pinned to commit hashes.

## Consequences

- Changes take a little longer to land but rarely break things.
- A few lint rules were relaxed where they fought standard style; each is commented in
  `eslint.config.js`.

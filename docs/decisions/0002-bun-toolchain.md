# 2. Use Bun for running, bundling, testing and installing

- Status: accepted
- Date: 2026-12-23

## Context

A static app needs a package manager, a bundler, a dev server and a test runner. Using one tool
for all four means one version to pin and fewer configuration files.

## Decision

Use Bun: `bun install`, `Bun.build` with HTML entry points, `Bun.serve` with hot reload for
development, and `bun test` with a simulated DOM (happy-dom) for unit tests. Pin the version in
`package.json` (`packageManager`), which CI reads.

## Consequences

- Builds and tests are fast and need no extra bundler or test framework.
- Browser tests still use Playwright, since they need real browser engines.
- ESLint and Stylelint run under Node through `bunx`; that is fine for linting.

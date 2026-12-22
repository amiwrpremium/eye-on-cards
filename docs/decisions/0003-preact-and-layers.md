# 3. Preact for the UI, with framework-free game logic

- Status: accepted
- Date: 2026-12-23

## Context

The app has a handful of screens and one timing-sensitive game loop. It should load fast on
phones and stay easy to test.

## Decision

- Render the UI with Preact (about 4 kB gzipped), using function components and hooks.
- Keep the rules in `src/domain` as pure TypeScript with no imports from the UI or the browser.
- Run rounds in `RoundController`, which takes its clock, sound and haptics as ports.

## Consequences

- The game can be tested in full, deal by deal, with a manual clock and no DOM.
- The UI could move to another framework without touching the rules.
- Some code passes services through a context rather than importing them directly.

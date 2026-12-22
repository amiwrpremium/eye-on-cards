# Architecture

Eye on Cards is a static web app: no server, no account, no network calls after it loads. The
code is split into layers that depend only inward, so the game rules can be tested without a
browser and the browser can be swapped for fakes in tests.

```mermaid
flowchart LR
  ui[ui: Preact screens] --> application
  ui --> domain
  application[application: round controller, preferences] --> domain[domain: pure game rules]
  infrastructure[infrastructure: browser adapters] -. implements ports .-> application
  bootstrap[bootstrap: composition root] --> ui
  bootstrap --> infrastructure
  sw[sw: service worker] --> offline[offline: caching rules]
```

## Layers

| Layer            | Knows about                    | Contents                                                                                   |
| ---------------- | ------------------------------ | ------------------------------------------------------------------------------------------ |
| `domain`         | nothing else                   | Cards, shuffling, question schedule and choice, the round state machine, scoring, settings |
| `application`    | `domain`                       | Ports (interfaces) for time, storage, sound and haptics; the round controller; preferences |
| `infrastructure` | `application`, `domain`        | Adapters for `setTimeout`, `localStorage`, Web Audio, vibration, theme, install, updates   |
| `ui`             | `application`, `domain`, infra | Components, screens, hooks, routing and Web Animations                                     |
| `bootstrap`      | everything                     | Builds the real services and renders the app (the only place that wires adapters to ports) |
| `offline`, `sw`  | nothing else                   | Cache-first rules and the service worker that uses them                                    |

## How a round runs

1. `startRound` shuffles the shoe with a seeded generator (seeded from `crypto.getRandomValues`)
   and plans when questions come.
2. `RoundController` drives the state machine in real time through the `Scheduler` port:
   `ready → showing → gap → showing … → asking → feedback → gap … → finished`.
   Every transition is a pure function; calling one in the wrong phase returns the state
   unchanged, so late timers and double taps are harmless.
3. The play screen subscribes to the controller, draws the current phase and animates the card
   with the Web Animations API. Leaving the page calls `stop()`.
4. At the end, `summarize` computes the score and `recordScore` keeps the best per decks and
   speed. Both are saved through the `PreferencesRepository`.

## Patterns

- **State machine** for a round (`domain/round.ts`), as a discriminated union so each phase only
  carries the data it has.
- **Ports and adapters** (`application/ports.ts`, `infrastructure/`): the core never touches a
  browser API directly.
- **Strategy**: the random source and the question picker are passed in, so tests replay exact
  rounds from a seed.
- **Facade and observer**: `RoundController` hides timers and the state machine behind
  `start / answer / continueNow / stop` and notifies subscribers.
- **Repository**: `PreferencesRepository` reads and writes versioned, validated JSON.
- **Composition root**: `bootstrap.tsx` is the only place that creates real adapters.
- **Dependency injection** through a Preact context (`ui/services.tsx`).

## Quality gates

- TypeScript in its strictest settings, for the app and separately for the service worker.
- 100% line and function coverage for unit tests, enforced by `bunfig.toml`.
- Browser tests in five browser setups, including axe accessibility scans in both themes.
- ESLint with type-aware, accessibility, security and hooks rules; Stylelint; markdownlint;
  cspell; EditorConfig; knip for unused code; size budgets; Lighthouse; CodeQL; zizmor and
  actionlint for workflows; gitleaks for secrets; OpenSSF Scorecard.

Decisions and their reasons are recorded in [decisions/](decisions/).

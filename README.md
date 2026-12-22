# Eye on Cards

[![CI](https://github.com/amiwrpremium/eye-on-cards/actions/workflows/ci.yml/badge.svg)](https://github.com/amiwrpremium/eye-on-cards/actions/workflows/ci.yml)
[![CodeQL](https://github.com/amiwrpremium/eye-on-cards/actions/workflows/codeql.yml/badge.svg)](https://github.com/amiwrpremium/eye-on-cards/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/amiwrpremium/eye-on-cards/badge)](https://scorecard.dev/viewer/?uri=github.com/amiwrpremium/eye-on-cards)

Train your card memory. Cards are dealt one at a time from one, two or three shuffled decks.
Every few cards the app shows a card and asks how many times it has been played so far.

**Play it:** <https://amiwrpremium.github.io/eye-on-cards/>

- No account, no tracking: settings and best scores stay on your device.
- Light and dark themes, plus an optional four-color deck.
- Sounds for dealing, right and wrong answers (made in the browser, nothing downloaded).
- Installs as an app and works offline.
- Fair play: leaving the app stops the round, and there is no way to scroll back.

## How a round works

1. All decks are shuffled into one pile.
2. Cards are dealt one by one: 2.5 s, 1.5 s or 0.8 s each, with a short blank in between.
3. After 8 cards, and then every 3 to 5 cards at random, a card appears with a dashed border.
4. Say how many times it has been played: 0 up to the number of decks. You have 5 seconds.
5. At the end you see your score, your mistakes and every card in the order dealt.

The full rules, with the numbers behind them, are in [docs/game-rules.md](docs/game-rules.md).

## Development

You need [Bun](https://bun.sh) 1.4.5 or newer.

```sh
make setup        # dependencies, git hooks and the browsers for browser tests
make dev          # http://localhost:3000 with hot reload
make              # lists every command
```

Every `make` command runs a script from `package.json`, so `bun run <script>` works the same.

| Command                     | What it does                                              |
| --------------------------- | --------------------------------------------------------- |
| `bun run dev`               | Development server with hot reload                        |
| `bun run build`             | Production build into `dist/`                             |
| `bun run preview`           | Serves `dist/` under `/eye-on-cards/`, like GitHub Pages  |
| `bun test`                  | Unit tests                                                |
| `bun run test:coverage`     | Unit tests; fails below 100% line and function coverage   |
| `bun run test:e2e`          | Browser tests in Chromium, Firefox, WebKit and two phones |
| `bun run lint`              | ESLint with type-aware rules                              |
| `bun run lint:css`          | Stylelint                                                 |
| `bun run lint:md`           | Markdown lint                                             |
| `bun run lint:spelling`     | Spell check                                               |
| `bun run lint:editorconfig` | Checks every file against `.editorconfig`                 |
| `bun run lint:unused`       | Finds unused files, exports and dependencies              |
| `bun run typecheck`         | TypeScript in strict mode, app and service worker         |
| `bun run format`            | Formats everything with Prettier                          |
| `bun run size`              | Checks the build against size budgets                     |
| `bun run icons`             | Redraws the app icons                                     |

The first browser test run needs the browsers: `bunx playwright install`.

### Git hooks

[Lefthook](https://lefthook.dev) runs on every commit: lint, format, spell check and type check
on staged files, and [Conventional Commits](https://www.conventionalcommits.org) for the message.
Unit tests and the unused-code check run before each push.

## Project layout

```text
src/
  domain/          Game rules: cards, shuffle, questions, the round state machine, scoring
  application/     Runs a round in real time; saves settings and scores (ports and use cases)
  infrastructure/  Browser adapters: timers, storage, Web Audio, vibration, theme, install, updates
  offline/         Caching rules for the service worker
  sw/              The service worker
  ui/              Preact components, screens, hooks and motion
  styles/          Design tokens and CSS
scripts/           Build, dev server, preview server, icons
e2e/               Playwright browser tests
docs/              Rules, architecture and decision records
```

How the pieces fit together: [docs/architecture.md](docs/architecture.md).

## Releases and deployment

Commits on `master` follow Conventional Commits. [release-please](https://github.com/googleapis/release-please)
keeps a release pull request open with the next version and changelog. Merging it tags a release,
builds the app, attaches the build to the release and deploys it to GitHub Pages.

One-time setup on GitHub:

1. **Settings → Pages → Source:** GitHub Actions.
2. **Settings → Secrets → Actions:** add `RELEASE_PLEASE_TOKEN`, a fine-grained token with
   contents, issues and pull request write access. Release pull requests then run CI. Without
   it, turn on **Settings → Actions → Allow GitHub Actions to create and approve pull requests**.
3. **Settings → Branches:** protect `master` and require the **CI passed** check.
4. Install the [Renovate app](https://github.com/apps/renovate) for dependency updates.
5. Leave CodeQL's default setup off; the CodeQL workflow does the scanning.

## License

[MIT](LICENSE)

# Contributing

Thanks for helping. This page covers setup, the checks your change needs to pass and how to
open a pull request.

## Setup

1. Install [Bun](https://bun.sh) 1.4.5 or newer.
2. `bun install` installs the dependencies and the git hooks.
3. `bun run dev` starts the app at <http://localhost:3000>.
4. `bunx playwright install` once, before the first browser test run.

## Making a change

- Keep game rules in `src/domain` free of browser and UI code. See
  [docs/architecture.md](docs/architecture.md).
- Add or update unit tests next to the code (`*.test.ts` or `*.test.tsx`). Coverage must stay at
  100% for lines and functions.
- Add a browser test in `e2e/` for anything a player would notice.
- Record structural decisions in [docs/decisions](docs/decisions/).

Before pushing, the same checks CI runs:

```sh
bun run lint && bun run lint:css && bun run lint:md && bun run lint:spelling
bun run typecheck
bun run test:coverage
bun run build && bun run size
bun run test:e2e
```

## Commits and pull requests

- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org):
  `feat: …`, `fix: …`, `docs: …`, `refactor: …`, `test: …`, `build: …`, `ci: …`, `chore: …`.
  The commit hook checks them.
- Keep commits small and focused; one idea per commit.
- Pull request titles follow the same format, since squash merges use the title.
- `feat` and `fix` commits appear in the changelog and decide the next version.

## Reporting a security problem

Please don't open a public issue. Follow [SECURITY.md](SECURITY.md).

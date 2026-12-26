# Contributing

Thanks for helping. This page covers setup, the checks your change needs to pass and how to
open a pull request.

## Setup

1. `make bootstrap` installs or upgrades Bun, lefthook, the GitHub CLI and the security tools
   for your system, then the dependencies, git hooks and test browsers. If you already have Bun
   1.4.5 or newer, `make setup` does only the project part.
2. `make dev` starts the app at <http://localhost:3000>.
3. `make` lists every other command.

## Making a change

- Keep game rules in `src/domain` free of browser and UI code. See
  [docs/architecture.md](docs/architecture.md).
- Add or update unit tests next to the code (`*.test.ts` or `*.test.tsx`). Coverage must stay at
  100% for lines and functions.
- Add a browser test in `e2e/` for anything a player would notice.
- Record structural decisions in [docs/decisions](docs/decisions/).

Before pushing, run the same checks CI runs:

```sh
make check   # lint, spelling, typos, links, schemas, Dockerfile, formatting, types, audit, tests, build, size
make e2e     # browser tests
```

If you change the `Dockerfile`, `compose.yaml` or `docker/`, also run `make docker-test` and
`make docker-e2e`; they need Docker. If you change `compose.monitoring.yaml` or `monitoring/`, run
`make monitoring-lint` and `make monitoring-test`, which also checks that nothing personal is kept.

`make ci` runs both.

## Branches, commits and pull requests

- Every change gets its own branch off `master`, named after its type: `feat/answer-time`,
  `fix/timer-in-safari`, `docs/game-rules`, `ci/macos-job`. Nothing is committed to `master`
  directly.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org), with a
  scope where one fits: `feat(settings): …`, `fix(round): …`, `docs: …`, `refactor: …`,
  `test(e2e): …`, `build: …`, `ci(github): …`, `chore: …`. The commit hook checks them.
- Keep commits small and focused, one idea each, and make every commit build and pass its tests
  on its own.
- Pull request titles follow the same format. The template asks what changed, why and how it was
  checked.
- Feature pull requests are merged with **Rebase and merge**, so each commit lands on `master` as
  it is. Renovate's and release-please's pull requests are squashed, so they land as one commit.
- `feat` and `fix` commits appear in the changelog and decide the next version.

## Reporting a security problem

Please don't open a public issue. Follow [SECURITY.md](SECURITY.md).

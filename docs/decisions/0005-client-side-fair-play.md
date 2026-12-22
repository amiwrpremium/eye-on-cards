# 5. Fair play without a server

- Status: accepted
- Date: 2026-12-23

## Context

Players shouldn't be able to cheat, but there are no accounts and no leaderboard, and a browser
can't stop someone reading the code or writing cards down.

## Decision

Make cheating pointless rather than impossible:

- Shuffle with a generator seeded from `crypto.getRandomValues`, never from a URL or saved seed.
- Show no card history during a round; the deal runs by itself; answers time out after 5 seconds.
- Stop the round when the page is hidden, loses focus or unloads. Stopped rounds don't count.
- Spread right answers evenly, so always tapping one number scores badly.
- Expose no test hooks: browser tests play by reading the screen, like a person.

## Consequences

- Scores are honest for anyone not working against themselves.
- A shared leaderboard later would need a server that deals the cards and checks answers.

# 5. Fair play without a server

- Status: accepted
- Date: 2026-12-23

## Context

Players shouldn't be able to cheat, but there are no accounts and no leaderboard, and a browser
can't stop someone reading the code or writing cards down.

## Decision

Make cheating pointless rather than impossible:

- Draw every random number for the shuffle and the questions from `crypto.getRandomValues`. A
  seeded generator would have a small seed that the first few cards could give away.
- Show no card history during a round; the deal runs by itself; answers time out after 5 seconds.
- Stop the round when the page is hidden, loses focus or unloads, or straight away if it is
  already hidden. Stopped rounds don't count, and Forward can't bring one back.
- Answers that arrive after the time limit count as no answer.
- Plan right answers so they come out even, so always tapping one number scores badly.
- Expose no test hooks: browser tests play by reading the screen, like a person.

## Consequences

- Scores are honest for anyone not working against themselves.
- A shared leaderboard later would need a server that deals the cards and checks answers.

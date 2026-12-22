# 6. Offline-first web app with a hand-written service worker

- Status: accepted
- Date: 2026-12-23

## Context

The app is small and never needs the network after the first visit. Players may use it on a
train or a plane. Updates must not interrupt a round.

## Decision

- The build lists every output file and bakes the list and a content hash into `sw.js`.
- The worker precaches the list, answers same-origin requests cache-first and serves the app
  page for every navigation.
- A new version waits until the player taps Reload on Home; it never takes over mid-round.
- The font is self-hosted and only the Latin subset ships.
- Sounds are synthesized with Web Audio, so there are no audio files to cache.

## Consequences

- After one visit, the app opens instantly and works with no connection.
- No third-party requests, so the Content Security Policy can be `default-src 'self'`.

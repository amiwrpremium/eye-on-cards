# Security policy

## Supported versions

Only the latest release gets fixes: the one live on GitHub Pages, and the `latest` Docker image.

## Reporting a vulnerability

Please report it privately through
[GitHub's private vulnerability reporting](https://github.com/amiwrpremium/eye-on-cards/security/advisories/new),
not in a public issue. Include what you found, how to reproduce it and what it affects.

You can expect a first reply within a week. Once a fix is released, the advisory is published
with credit to you, unless you prefer otherwise.

## What the app does to stay safe

- Everything runs in the browser; there is no server and no account.
- Settings and scores stay in the browser's local storage and are never sent anywhere.
- A strict Content Security Policy allows scripts, styles, fonts and images from the app's own
  origin only.
- The optional Docker image runs nginx as an unprivileged user with a config it can't change,
  sends the Content Security Policy and other security headers on every response, is scanned
  with Trivy and Grype and is signed with Cosign. Its optional monitoring keeps no IP addresses,
  browsers or query strings, and can't reach the internet. See
  [docs/self-hosting.md](docs/self-hosting.md).
- Dependencies are pinned and updated by Renovate; CI runs CodeQL, dependency review, secret
  scanning and OpenSSF Scorecard.

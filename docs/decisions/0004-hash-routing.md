# 4. Hash-based routing

- Status: accepted
- Date: 2026-12-23

## Context

GitHub Pages serves static files from a sub-folder (`/eye-on-cards/`) and has no rewrite rules,
so a path like `/eye-on-cards/settings` would return 404 on reload.

## Decision

Use hash routes (`#/settings`, `#/play`) with the History API for back and forward. Build with
relative asset paths so the same build works from any folder.

## Consequences

- Every screen survives a reload, online or offline, with no server setup.
- A reload on `#/play` or `#/results` goes to Home: a round can't be resumed, by design.

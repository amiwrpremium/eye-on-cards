# 8. An optional Docker image for self-hosting

- Status: accepted; the monitoring part is replaced by [9](0009-opt-in-monitoring.md)
- Date: 2026-12-23

## Context

GitHub Pages hosts the app and needs no server of ours. Some people want their own copy, on a home
server or an intranet. GitHub Pages also can't send HTTP headers, so the Content Security Policy
lives in a meta tag, which can't forbid framing.

## Decision

- Publish an optional image with each release: the production build served by the official nginx
  image on Alpine, on nginx's stable line, for amd64 and arm64.
- Run nginx as its unprivileged user on port 8080, with a config and files it can't change, and
  make the Compose file run it with a read-only file system, no capabilities and resource limits.
- Send real security headers from nginx: the page's Content Security Policy, written from the
  build so the two can't drift, plus `frame-ancestors 'none'`, cross-origin isolation and the
  usual hardening headers. Keep IP addresses out of the access log.
- Upgrade Alpine's packages when the image is built, because the official image can trail
  Alpine's security fixes by weeks. Pin both base images by digest and let Renovate update them.
- Test the image on every pull request on both architectures: lint, a scripted check of pages and
  headers, and the Chromium browser tests against the running container. Scan it with Trivy and
  Grype. Sign release images with Cosign and attach provenance and an SBOM.
- No monitoring stack such as Prometheus, Grafana or Loki. The app has no server code and sends
  nothing anywhere, so they would only watch nginx serve static files, and they would be more
  software to keep patched. nginx's log goes to `docker compose logs`.

## Consequences

- GitHub Pages stays the main host; nothing about it changes.
- The image tests are required checks, so a change that breaks the image can't be merged. The
  vulnerability scans aren't required: a newly published problem in the base image shouldn't
  block unrelated changes, and the weekly scan reports it.
- Builds aren't byte-for-byte reproducible, because `apk upgrade` takes whatever Alpine has
  published that day.
- Releasing the arm64 image needs QEMU, because the upgrade runs inside it.

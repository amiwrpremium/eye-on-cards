# 9. Opt-in monitoring that keeps nothing about visitors

- Status: accepted; replaces the monitoring part of [8](0008-optional-docker-image.md)
- Date: 2026-12-23

## Context

[Decision 8](0008-optional-docker-image.md) left out a monitoring stack, because the app has no
server code. People who host their own copy still want to see whether it is up, how busy it is,
how fast it answers and what fails. The app promises not to track anyone, and that has to hold
for whoever runs the server too.

## Decision

- Offer Prometheus, Loki, Tempo and Grafana, with Alloy as the collector, in a second Compose file
  (`compose.monitoring.yaml`) that runs on top of the app's. Without it, nothing changes: the
  default image has no telemetry at all.
- Build a second image variant (`-otel`) on the official nginx image that has the OpenTelemetry
  module. The monitoring setup mounts the config that loads the module and ships the log, so the
  default config only gains two empty include points.
- Keep nothing that identifies a visitor:
  - the access log has no IP addresses, browsers or query strings, in Loki as on disk;
  - Alloy deletes the visitor's address, port and browser from every span and strips query
    strings, before Tempo stores anything;
  - metrics are counts and durations only.
- Keep data for a limited time: logs 7 days, traces 3 days, metrics 15 days.
- Put every service but Grafana on a network with no internet access, and turn off usage reports,
  update checks and plugin downloads everywhere, so nothing collected can leave the machine.
- Lock the services down like the app: read-only file systems, no capabilities, no privilege
  escalation, memory limits, Grafana on localhost only, with a random admin password made on
  first start.
- Test it in CI: start everything, send requests that carry a made-up email address and browser
  name, check that metrics, logs and traces arrive, and that neither the address, the browser nor
  an IP address was kept.

## Consequences

- People who host their own copy get a dashboard, linked logs and traces, and alerts, by running one command.
- Six more images to keep updated; Renovate groups their updates.
- The `-otel` image is larger (about 116 MB against 22 MB), because the official image with the
  module carries nginx's other modules too. Only the monitoring setup uses it.
- The monitoring check isn't a required check yet: it starts seven containers and waits for data,
  so it is slower and more likely to be flaky than the others.

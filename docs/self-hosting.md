# Self-hosting with Docker

Eye on Cards lives on GitHub Pages: <https://amiwrpremium.github.io/eye-on-cards/>. The Docker
image is optional, for running your own copy on a home server, an intranet or your own domain.

## What's in the image

- The production build, served by the official nginx image on Alpine, from nginx's stable line.
  Alpine's security fixes are applied when the image is built.
- nginx runs as its unprivileged user (101) on port 8080. Its config and the site belong to root,
  so the server can read them but not change them.
- Every response, error pages included, sends security headers:
  - a Content Security Policy, the same as the page's, that also forbids framing;
  - cross-origin isolation (`Cross-Origin-Opener-Policy`, `-Embedder-Policy` and
    `-Resource-Policy`);
  - `X-Content-Type-Options`, `X-Frame-Options` and `Referrer-Policy: no-referrer`;
  - a `Permissions-Policy` that turns off the camera, microphone, location and the rest.
- Files with a hash in their name are cached for a year; everything else is checked on each
  visit, so a new release reaches people at once.
- Only GET and HEAD are answered. Folder listings, hidden files and paths outside the site return
  errors.
- The access log has no IP addresses or browser details.
- `/healthz` answers the container's health check.
- About 22 MB, for `linux/amd64` and `linux/arm64`.

## Run the published image

Each release publishes the image to the GitHub Container Registry, tagged `1.2.3`, `1.2`, `1`
(from 1.0.0 on) and `latest`:

```bash
docker run --detach --name eye-on-cards --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges -p 127.0.0.1:8080:8080 ghcr.io/amiwrpremium/eye-on-cards:latest
```

Then open <http://localhost:8080>. To keep a server on one version, use a version tag or the
image's digest instead of `latest`.

## Run it with Docker Compose

[`compose.yaml`](../compose.yaml) runs the image with a read-only file system, every Linux
capability dropped, no privilege escalation, memory, CPU and process limits, and log rotation.

From a checkout, build this version and start it:

```bash
docker compose up --detach --build --wait
```

`make up` does the same, `make down` stops it and `make logs` follows the log.

To run a published image instead of building one, put this line in a `.env` file next to
`compose.yaml`:

```dotenv
EYE_ON_CARDS_IMAGE=ghcr.io/amiwrpremium/eye-on-cards:latest
```

Then pull it and start it without building:

```bash
docker compose pull
```

```bash
docker compose up --detach --no-build --wait
```

| Variable               | Default              | What it does                                         |
| ---------------------- | -------------------- | ---------------------------------------------------- |
| `EYE_ON_CARDS_IMAGE`   | `eye-on-cards:local` | The image to run, or to tag the build with           |
| `EYE_ON_CARDS_ADDRESS` | `127.0.0.1`          | Address to listen on; `0.0.0.0` serves other devices |
| `EYE_ON_CARDS_PORT`    | `8080`               | Port on the host                                     |

## Serve other devices over HTTPS

Browsers install the app and keep it working offline only over HTTPS, or on `localhost`. To use
it from other devices, put it behind a proxy that adds HTTPS, such as Caddy, Traefik or nginx,
and send `Strict-Transport-Security` from there. With [Caddy](https://caddyserver.com), which
gets the certificate by itself:

```caddyfile
cards.example.com {
  reverse_proxy localhost:8080
  header Strict-Transport-Security "max-age=31536000; includeSubDomains"
}
```

Serve it at the root of a host name, as above.

## Add it to the home screen

Once it is served over HTTPS, or opened on `localhost`, it installs like the GitHub Pages version:
the browser's Install button on a computer or Android, or **Share → Add to Home Screen** on
iPhone and iPad. Installed, it works offline. Nothing about this changes with monitoring on: the
app itself never sends anything anywhere, and its Content Security Policy wouldn't let it.

## Monitoring

An optional set of services shows how the server is doing: whether it is up, how busy it is, how
fast it answers and what fails. It runs on top of the app with a second Compose file,
[`compose.monitoring.yaml`](../compose.monitoring.yaml):

```bash
make monitoring
```

Then open Grafana on <http://localhost:3001>. Sign in as `admin` with the password in
`monitoring/grafana/admin.env`, which `make monitoring` creates the first time. The Eye on Cards
dashboard opens by itself. `make monitoring-down` stops everything; `make monitoring-reset` also
deletes the stored data.

| Service                                                              | What it does                                                      |
| -------------------------------------------------------------------- | ----------------------------------------------------------------- |
| [Prometheus](https://prometheus.io)                                  | Request and connection counts from nginx, and response times      |
| [Loki](https://grafana.com/oss/loki/)                                | The access log, searchable, with each line linked to its trace    |
| [Tempo](https://grafana.com/oss/tempo/)                              | A trace for each request: path, status, size and how long it took |
| [Grafana](https://grafana.com/oss/grafana/)                          | The dashboard, the log and trace search, and alerts               |
| [Alloy](https://grafana.com/oss/alloy-opentelemetry-collector/)      | Collects nginx's log and traces, and removes anything personal    |
| [nginx exporter](https://github.com/nginx/nginx-prometheus-exporter) | Turns nginx's status page into Prometheus metrics                 |

The app runs as the image's `-otel` variant, which has nginx's OpenTelemetry module. To run a
published one instead of building it, set `EYE_ON_CARDS_OTEL_IMAGE`, for example to
`ghcr.io/amiwrpremium/eye-on-cards:latest-otel`. Grafana listens on `GRAFANA_ADDRESS` (default
`127.0.0.1`) and `GRAFANA_PORT` (default `3001`).

### What it keeps, and what it doesn't

Nothing that identifies a person using the app is kept:

- The access log has no IP addresses, browsers or query strings, only the time, method, path,
  status, size, duration and a random trace ID.
- nginx adds the visitor's address and browser to every trace; Alloy deletes them, and any query
  string, before Tempo stores the trace.
- Metrics are counts and durations only.
- Logs are kept for 7 days, traces for 3 and metrics for 15.
- Every service but Grafana is on a network with no internet access. None of them sends usage
  reports, Grafana checks for no updates and downloads no plugins, so nothing leaves the machine.

`make monitoring-test` proves it: it sends requests with a made-up email address in the query
string and a made-up browser name, then checks that metrics, logs and traces arrived and that the
address, the browser and any IP address were not kept anywhere.

### Lock-down

Every service runs with a read-only file system, no Linux capabilities, no privilege escalation
and a memory limit. Grafana is the only one with a port on the host, on this computer only,
without sign-up or anonymous access. Its admin password only takes effect the first time Grafana
starts; to change it later, use **Profile → Change password** in Grafana.

## Check that an image is genuine

Release images are signed with Cosign, without keys, by the Docker workflow. Check the signature:

```bash
cosign verify ghcr.io/amiwrpremium/eye-on-cards:latest --certificate-identity-regexp '^https://github\.com/amiwrpremium/eye-on-cards/\.github/workflows/docker\.yml@' --certificate-oidc-issuer https://token.actions.githubusercontent.com
```

Check where it was built, from GitHub's build attestation:

```bash
gh attestation verify oci://ghcr.io/amiwrpremium/eye-on-cards:latest --repo amiwrpremium/eye-on-cards
```

Each image also carries SLSA provenance and a software bill of materials. List its packages:

```bash
docker buildx imagetools inspect ghcr.io/amiwrpremium/eye-on-cards:latest --format '{{ json .SBOM }}'
```

## Build and check it yourself

| Command                | What it does                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| `make docker-build`    | Builds the image as `eye-on-cards:local`                                                      |
| `make docker-test`     | Starts it with Compose, checks pages, caching and headers, stops it                           |
| `make docker-e2e`      | Starts it with Compose, runs the Chromium browser tests, stops it                             |
| `make docker-scan`     | Scans it with Trivy and Grype for fixable high or critical problems                           |
| `make docker-lint`     | Lints the Dockerfile with hadolint and checks the Compose file                                |
| `make monitoring-test` | Starts everything with monitoring, checks data arrives and nothing personal is kept, stops it |
| `make monitoring-lint` | Checks the Prometheus, Loki and Alloy configs with their own tools                            |

`make bootstrap` installs hadolint, Trivy and Grype; Docker you install yourself.

## How CI checks it

On every pull request and push, the [Docker workflow](../.github/workflows/docker.yml):

1. lints the Dockerfile with hadolint and checks the Compose file;
2. builds the image on amd64 and arm64 runners and starts it the way Compose runs it;
3. checks its pages, status codes, caching and security headers with
   [`scripts/docker-smoke.sh`](../scripts/docker-smoke.sh);
4. runs the Chromium browser tests against it;
5. scans both variants with Trivy and Grype, reports every finding to code scanning, and fails on
   high or critical problems that have a fix;
6. starts the monitoring setup and runs
   [`scripts/monitoring-smoke.sh`](../scripts/monitoring-smoke.sh).

Steps 1 to 4 are required checks. The scans run again every week, to catch problems found in the
base image after a release.

Each release builds both variants again for both platforms, without a build cache, pushes them,
signs them and attaches their provenance and bills of materials. Renovate updates the base images. A new
nginx image is released as a fix, so the published image gets it.

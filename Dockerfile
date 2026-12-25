# syntax=docker/dockerfile:1@sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183
# check=error=true

# slim: the default image. otel: the same, on the nginx image that has the
# OpenTelemetry module, for the monitoring setup in compose.monitoring.yaml.
ARG NGINX_VARIANT=slim

# Eye on Cards served by nginx as an unprivileged user, with a config it can't change.
#   make docker-build   build it as eye-on-cards:local
#   make up             build and start it with Docker Compose on http://localhost:8080
# See docs/self-hosting.md.

# 1. Build the app. The files it makes are the same on every platform, so this
#    stage runs on the build machine's own platform even for an arm64 image.
FROM --platform=$BUILDPLATFORM oven/bun:1.4.5-alpine@sha256:da816670775f4c2b4e990b6b1847cf5540dcdc721a42033dd331ce7a88ba6a3b AS build
WORKDIR /app

# Only the packages the app ships (Preact and the font), and no install scripts.
COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile --production --ignore-scripts

COPY tsconfig.json ./
COPY scripts/build.ts scripts/copy-fonts.ts scripts/paths.ts scripts/nginx-csp.sh ./scripts/
COPY public ./public
COPY src ./src

# The 404 page links to the site root instead of the GitHub Pages address.
ENV SITE_URL=/
RUN bun run build \
  && rm dist/.nojekyll \
  && sh scripts/nginx-csp.sh dist/index.html > content-security-policy.conf

# 2. Serve it with the official nginx image, run as its unprivileged nginx user.
FROM nginx:1.30.9-alpine-slim@sha256:2192246648c6f5e77d39051cc572201eca0eb006a4bad0347eeab4768415b682 AS nginx-slim
FROM nginx:1.30.9-alpine-otel@sha256:9f3fd297efb9e047fc24fbef40628e1e525e9e6a22fffcb769111e3f3032c99e AS nginx-otel
# One of the two stages just above, each pinned by digest. hadolint takes it for an unpinned image.
# hadolint ignore=DL3006
FROM nginx-${NGINX_VARIANT}

LABEL org.opencontainers.image.title="Eye on Cards" \
  org.opencontainers.image.description="Train your card memory: cards are dealt one by one; say how many times each has been played." \
  org.opencontainers.image.authors="amiwrpremium" \
  org.opencontainers.image.url="https://amiwrpremium.github.io/eye-on-cards/" \
  org.opencontainers.image.source="https://github.com/amiwrpremium/eye-on-cards" \
  org.opencontainers.image.documentation="https://github.com/amiwrpremium/eye-on-cards/blob/master/docs/self-hosting.md" \
  org.opencontainers.image.licenses="MIT" \
  maintainer="amiwrpremium"

# Security fixes Alpine published after the base image was built (nginx itself
# stays at the pinned version), and none of the base image's start-up scripts,
# default config or default page.
RUN apk upgrade --no-cache \
  && rm -rf /docker-entrypoint.sh /docker-entrypoint.d /etc/nginx/conf.d /usr/share/nginx/html \
  && mkdir -p /etc/eye-on-cards/modules.d /etc/eye-on-cards/http.d

# Owned by root, so the server can read the config and the site but not change them.
COPY docker/nginx.conf docker/security-headers.conf /etc/eye-on-cards/
COPY --from=build /app/content-security-policy.conf /etc/eye-on-cards/
COPY --from=build /app/dist/ /srv/eye-on-cards/

USER 101:101
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["wget", "--quiet", "--spider", "http://127.0.0.1:8080/healthz"]

# nginx itself, logging start-up errors to stderr instead of a file.
ENTRYPOINT ["nginx", "-e", "stderr", "-c", "/etc/eye-on-cards/nginx.conf"]
CMD ["-g", "daemon off;"]

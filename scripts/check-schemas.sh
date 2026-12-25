#!/usr/bin/env bash
# Checks every config file against its published JSON Schema, so a typo or a
# renamed option fails here instead of being ignored by the tool that reads it.
# Needs uv (`make bootstrap` installs it). Run with `make schemas`.
set -euo pipefail

cd "$(dirname "$0")/.."

# renovate: datasource=pypi depName=check-jsonschema
CHECK_JSONSCHEMA_VERSION=0.40.0
CHECK=(uvx --quiet --with pyjson5 "check-jsonschema@${CHECK_JSONSCHEMA_VERSION}")

# Schemas come from other sites, which sometimes fail for a moment (a 503). A
# failed download is tried up to three times; a file that breaks its schema
# fails straight away.
check() {
  local attempt output
  for attempt in 1 2 3; do
    if output=$("${CHECK[@]}" "$@" 2>&1); then
      printf '%s\n' "${output}"
      return 0
    fi
    if [[ "${attempt}" -eq 3 ]] || ! grep -q 'FailedDownloadError' <<<"${output}"; then
      printf '%s\n' "${output}" >&2
      return 1
    fi
    echo "Downloading a schema failed; trying again in 10 seconds (${attempt} of 3)" >&2
    sleep 10
  done
}

builtin() { check --builtin-schema "$@"; }
remote() { check --schemafile "$@"; }

builtin vendor.github-workflows .github/workflows/*.yml
builtin vendor.github-actions .github/actions/*/action.yml
builtin vendor.compose-spec compose.yaml compose.monitoring.yaml
remote https://json.schemastore.org/prometheus.json monitoring/prometheus/prometheus.yml
remote https://json.schemastore.org/prometheus.rules.json monitoring/prometheus/alerts.yml
remote https://docs.renovatebot.com/renovate-schema.json renovate.json
remote https://raw.githubusercontent.com/googleapis/release-please/main/schemas/config.json \
  release-please-config.json
remote https://raw.githubusercontent.com/evilmartians/lefthook/master/schema.json lefthook.yml
remote https://json.schemastore.org/package.json package.json
remote https://json.schemastore.org/tsconfig.json tsconfig.json
remote https://json.schemastore.org/web-manifest-combined.json public/manifest.webmanifest
remote https://json.schemastore.org/codecov.json codecov.yml
remote https://raw.githubusercontent.com/streetsidesoftware/cspell/main/cspell.schema.json cspell.json
remote https://unpkg.com/knip@6/schema.json knip.json
remote https://html-validate.org/schemas/config.json .htmlvalidate.json
remote ./node_modules/@stryker-mutator/core/schema/stryker-schema.json stryker.config.json
check --default-filetype json5 --schemafile \
  https://raw.githubusercontent.com/DavidAnson/markdownlint-cli2/main/schema/markdownlint-cli2-config-schema.json \
  .markdownlint-cli2.jsonc

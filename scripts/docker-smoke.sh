#!/usr/bin/env bash
# Checks a running Eye on Cards container: its pages, status codes, caching and
# security headers.
#
#   bash scripts/docker-smoke.sh [base URL]   default http://localhost:8080
#
# `make docker-test` starts the container with Docker Compose and runs this;
# so does the Docker workflow in CI. Needs curl.
set -euo pipefail

BASE_URL="${1:-http://localhost:8080}"
BASE_URL="${BASE_URL%/}"
failures=0

if [[ -t 1 ]]; then
  GREEN=$'\033[32m' RED=$'\033[31m' RESET=$'\033[0m'
else
  GREEN='' RED='' RESET=''
fi

pass() { printf '  %sok%s    %s\n' "${GREEN}" "${RESET}" "$1"; }
fail() {
  printf '  %sFAIL%s  %s\n' "${RED}" "${RESET}" "$1"
  failures=$((failures + 1))
}

# The status line and headers of a GET request, without carriage returns.
headers_of() { curl -sS -o /dev/null -D - "$@" | tr -d '\r'; }

status_of() { curl -sS -o /dev/null -w '%{http_code}' "$@"; }

# The value of one header in a header dump; names are matched in any case.
header_value() {
  local name
  name="$(printf '%s' "$2" | tr '[:upper:]' '[:lower:]')"
  printf '%s\n' "$1" | awk -v name="${name}" '
    { field = tolower(substr($0, 1, index($0, ":") - 1)) }
    field == name { sub(/^[^:]*:[ \t]*/, ""); print; exit }'
}

expect_status() {
  local expected="$1" description="$2" actual
  shift 2
  actual="$(status_of "$@")"
  if [[ "${actual}" == "${expected}" ]]; then
    pass "${description} (${actual})"
  else
    fail "${description}: expected ${expected}, got ${actual}"
  fi
}

expect_header() {
  local dump="$1" name="$2" expected="$3" description="$4" actual
  actual="$(header_value "${dump}" "${name}")"
  if [[ "${actual}" == "${expected}" ]]; then
    pass "${description}"
  else
    fail "${description}: ${name} is '${actual}', expected '${expected}'"
  fi
}

expect_header_match() {
  local dump="$1" name="$2" pattern="$3" description="$4" actual
  actual="$(header_value "${dump}" "${name}")"
  if [[ "${actual}" =~ ${pattern} ]]; then
    pass "${description}"
  else
    fail "${description}: ${name} is '${actual}', expected to match ${pattern}"
  fi
}

echo "Checking ${BASE_URL}"

echo "Health"
expect_status 200 'the health check answers' "${BASE_URL}/healthz"

echo "The app"
page="$(curl -sS "${BASE_URL}/")"
home="$(headers_of "${BASE_URL}/")"
expect_status 200 'the page loads' "${BASE_URL}/"
expect_status 200 'HEAD works too' --head "${BASE_URL}/"
expect_header "${home}" content-type 'text/html; charset=utf-8' 'it is HTML in UTF-8'
expect_header "${home}" cache-control 'no-cache' 'browsers check for a new page on each visit'
expect_header "${home}" server 'nginx' 'the server does not give its version'

echo "Security headers"
policy="$(printf '%s' "${page}" | sed -n 's/.*<meta http-equiv="Content-Security-Policy" content="\([^"]*\)">.*/\1/p')"
expect_header "${home}" content-security-policy "${policy}; frame-ancestors 'none'" \
  'the Content Security Policy header matches the page and forbids framing'
expect_header "${home}" x-content-type-options 'nosniff' 'no content sniffing'
expect_header "${home}" x-frame-options 'DENY' 'no framing in older browsers'
expect_header "${home}" referrer-policy 'no-referrer' 'no referrer is sent'
expect_header "${home}" cross-origin-opener-policy 'same-origin' 'cross-origin opener isolation'
expect_header "${home}" cross-origin-embedder-policy 'require-corp' 'cross-origin embedder isolation'
expect_header "${home}" cross-origin-resource-policy 'same-origin' 'other sites cannot embed its files'
expect_header_match "${home}" permissions-policy 'camera=\(\).*microphone=\(\)' 'camera and microphone are off'

echo "Files"
script="$(printf '%s' "${page}" | grep -o 'assets/index-[a-z0-9]*\.js' | head -n 1)"
asset="$(headers_of -H 'Accept-Encoding: gzip' "${BASE_URL}/${script}")"
expect_status 200 "the app script loads (${script})" "${BASE_URL}/${script}"
expect_header "${asset}" cache-control 'public, max-age=31536000, immutable' 'hashed files are cached for good'
expect_header "${asset}" content-encoding 'gzip' 'text is compressed'
worker="$(headers_of "${BASE_URL}/sw.js")"
expect_status 200 'the service worker loads' "${BASE_URL}/sw.js"
expect_header_match "${worker}" content-type '^(application|text)/javascript' 'the service worker is JavaScript'
expect_header "${worker}" cache-control 'no-cache' 'the service worker is never cached'
manifest="$(headers_of "${BASE_URL}/manifest.webmanifest")"
expect_header_match "${manifest}" content-type '^application/manifest\+json' 'the manifest has its own type'
font="$(headers_of "${BASE_URL}/assets/fonts/roboto-latin-wght-normal.woff2")"
expect_header "${font}" content-type 'font/woff2' 'the font loads as a font'
expect_header "${font}" cache-control 'public, max-age=86400' 'files without a hash are cached for a day'

echo "Errors"
expect_status 404 'a missing page is not found' "${BASE_URL}/no-such-page"
if curl -sS "${BASE_URL}/no-such-page" | grep -q 'Open Eye on Cards</a>'; then
  pass 'the 404 page links back to the app'
else
  fail 'the 404 page does not link back to the app'
fi
missing="$(headers_of "${BASE_URL}/no-such-page")"
expect_header_match "${missing}" content-security-policy "frame-ancestors 'none'" 'error pages get the security headers too'
expect_status 404 'the 404 page itself is not served directly' "${BASE_URL}/404.html"
expect_status 404 'folders are not listed' "${BASE_URL}/assets/"
expect_status 404 'hidden files are not served' "${BASE_URL}/.nojekyll"
expect_status 404 'git files are not served' "${BASE_URL}/.git/config"
expect_status 400 'paths outside the site are refused' --path-as-is "${BASE_URL}/../etc/passwd"
expect_status 405 'POST is refused' -X POST "${BASE_URL}/"
expect_status 405 'TRACE is refused' -X TRACE "${BASE_URL}/"
refused="$(curl -sS -o /dev/null -D - -X POST "${BASE_URL}/" | tr -d '\r')"
expect_header "${refused}" allow 'GET, HEAD' 'a refused method says which methods work'

if ((failures > 0)); then
  printf '\n%d check(s) failed.\n' "${failures}"
  exit 1
fi
printf '\nEvery check passed.\n'

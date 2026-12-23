#!/usr/bin/env bash
# Checks the monitoring setup from compose.monitoring.yaml end to end. It
# sends the app requests that carry a made-up email address in the query
# string and a made-up browser name, then asks Grafana whether Prometheus,
# Loki and Tempo got them, and checks that none of them kept the address, the
# browser or an IP address.
#
#   bash scripts/monitoring-smoke.sh [app URL] [Grafana URL]
#
# Defaults: http://localhost:8080 and http://localhost:3001. Reads Grafana's
# password from monitoring/grafana/admin.env. `make monitoring-test` starts
# everything and runs this; so does the Docker workflow in CI. Needs curl.
set -euo pipefail

cd "$(dirname "$0")/.."

APP_URL="${1:-http://localhost:8080}"
GRAFANA_URL="${2:-http://localhost:3001}"
COMPOSE=(docker compose -f compose.yaml -f compose.monitoring.yaml)
PASSWORD="$(sed -n 's/^GF_SECURITY_ADMIN_PASSWORD=//p' monitoring/grafana/admin.env)"
MARKER="smoke-$(date +%s)-${RANDOM}"
EMAIL="someone@example.com"
BROWSER="SmokeTestBrowser/1.0"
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

# GET from Grafana's API as admin. The password goes to curl on stdin, so it
# never shows in the process list.
grafana() {
  local path="$1"
  shift
  printf 'user = "admin:%s"\n' "${PASSWORD}" | curl -fsS -K - "$@" "${GRAFANA_URL}${path}"
}

# Runs a check until it passes or the time runs out, then reports it.
eventually() {
  local seconds="$1" description="$2"
  shift 2
  local deadline=$((SECONDS + seconds))
  until "$@" > /dev/null 2>&1; do
    if ((SECONDS >= deadline)); then
      fail "${description} (gave up after ${seconds} s)"
      return 0
    fi
    sleep 3
  done
  pass "${description}"
}

prometheus_value() {
  grafana /api/datasources/proxy/uid/prometheus/api/v1/query -G --data-urlencode "query=$1" |
    sed -n 's/.*"value":\[[^,]*,"\([^"]*\)"\].*/\1/p'
}

prometheus_is_positive() {
  local value
  value="$(prometheus_value "$1")"
  [[ -n "${value}" ]] && awk -v v="${value}" 'BEGIN { exit !(v > 0) }'
}

loki_lines() {
  grafana /api/datasources/proxy/uid/loki/loki/api/v1/query_range -G \
    --data-urlencode "query={service=\"eye-on-cards\"} |= \"${MARKER}\"" \
    --data-urlencode 'limit=50' --data-urlencode "start=$(($(date +%s) - 600))000000000"
}

loki_has_marker() { loki_lines | grep -q "${MARKER}"; }

tempo_search() {
  grafana /api/datasources/proxy/uid/tempo/api/search -G \
    --data-urlencode "q={ span.http.target = \"/${MARKER}\" }" --data-urlencode 'limit=5'
}

tempo_trace_id() { tempo_search | grep -o '"traceID":"[0-9a-f]*"' | head -n 1 | cut -d '"' -f 4; }

tempo_has_marker() { [[ -n "$(tempo_trace_id)" ]]; }

echo "Checking the monitoring setup (app ${APP_URL}, Grafana ${GRAFANA_URL})"

echo "Grafana"
eventually 90 'Grafana is up' curl -fsS "${GRAFANA_URL}/api/health"
for source in prometheus loki tempo; do
  eventually 60 "the ${source} data source works" grafana "/api/datasources/uid/${source}/health"
done
if grafana /api/dashboards/uid/eye-on-cards | grep -q '"title":"Eye on Cards"'; then
  pass 'the Eye on Cards dashboard is there'
else
  fail 'the Eye on Cards dashboard is missing'
fi

echo "Traffic"
for _ in 1 2 3 4 5; do
  curl -fsS -o /dev/null -A "${BROWSER}" "${APP_URL}/?email=${EMAIL}"
  curl -sS -o /dev/null -A "${BROWSER}" "${APP_URL}/${MARKER}?email=${EMAIL}"
done
pass "sent 10 requests marked ${MARKER}"

echo "Metrics (Prometheus)"
eventually 60 'nginx is up, as the exporter sees it' prometheus_is_positive 'nginx_up'
eventually 60 'nginx has counted requests' prometheus_is_positive 'sum(nginx_http_requests_total)'
eventually 120 'Tempo has turned traces into request metrics' \
  prometheus_is_positive 'sum(traces_spanmetrics_calls_total{service="eye-on-cards"})'

echo "Logs (Loki)"
eventually 90 'the access log reached Loki' loki_has_marker
lines="$(loki_lines || true)"
if grep -q '"status":"404"' <<< "${lines}"; then
  pass 'log lines are labelled with their status code'
else
  fail 'log lines have no status code label'
fi
if grep -q 'trace_id=[0-9a-f]\{32\}' <<< "${lines}"; then
  pass 'log lines link to their trace'
else
  fail 'log lines have no trace ID'
fi

echo "Traces (Tempo)"
eventually 120 'the request reached Tempo' tempo_has_marker
trace_id="$(tempo_trace_id || true)"
trace=''
if [[ -n "${trace_id}" ]]; then
  trace="$(grafana "/api/datasources/proxy/uid/tempo/api/v2/traces/${trace_id}" || true)"
fi
if grep -q '"http.status_code"' <<< "${trace}"; then
  pass 'the trace has the status code and path'
else
  fail 'the trace is missing or has no status code'
fi

echo "Nothing personal is kept"
for attribute in net.sock.peer.addr net.sock.peer.port http.user_agent client.address user_agent.original; do
  if grep -q "\"${attribute}\"" <<< "${trace}"; then
    fail "the trace still has ${attribute}"
  else
    pass "the trace has no ${attribute}"
  fi
done
for name in "${EMAIL}" "${BROWSER}" 'email='; do
  if grep -qF "${name}" <<< "${lines}${trace}"; then
    fail "'${name}' was stored"
  else
    pass "'${name}' was not stored in logs or traces"
  fi
done
if grep -Eq '(^|[^0-9.])([0-9]{1,3}\.){3}[0-9]{1,3}([^0-9.]|$)' <<< "${lines}"; then
  fail 'a log line has an IP address'
else
  pass 'no log line has an IP address'
fi

echo "No internet access"
if "${COMPOSE[@]}" exec -T prometheus wget -q -T 5 -O /dev/null https://example.com > /dev/null 2>&1; then
  fail 'Prometheus reached the internet'
else
  pass 'the monitoring network cannot reach the internet'
fi

if ((failures > 0)); then
  printf '\n%d check(s) failed.\n' "${failures}"
  exit 1
fi
printf '\nEvery check passed.\n'

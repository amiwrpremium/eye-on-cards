#!/bin/sh
# Prints the nginx directive that sends the built page's Content Security Policy
# as a header as well. The header also covers the 404 page and forbids other
# sites from framing the app, which a policy in a meta tag can't do.
#
#   sh scripts/nginx-csp.sh dist/index.html > content-security-policy.conf
#
# The Dockerfile runs this; it needs only a POSIX shell and sed.
set -eu

page="${1:?usage: nginx-csp.sh path/to/index.html}"
policy="$(sed -n 's/.*<meta http-equiv="Content-Security-Policy" content="\([^"]*\)">.*/\1/p' "$page")"

if [ -z "$policy" ]; then
  echo "No Content Security Policy found in $page" >&2
  exit 1
fi

printf 'add_header Content-Security-Policy "%s; frame-ancestors '"'"'none'"'"'" always;\n' "$policy"

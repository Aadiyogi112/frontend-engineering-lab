#!/usr/bin/env bash
set -euo pipefail

origin=${1:-http://127.0.0.1:4173}
work=$(mktemp -d)
trap 'rm -r "$work"' EXIT

curl -fsS -D "$work/root-headers" "$origin/" -o "$work/root"
curl -fsS "$origin/fel-17-smoke/nested" -o "$work/nested"
cmp "$work/root" "$work/nested"
grep -qi '^cache-control: no-cache' "$work/root-headers"
for header in Content-Security-Policy X-Content-Type-Options X-Frame-Options Referrer-Policy Permissions-Policy; do
  grep -qi "^${header}:" "$work/root-headers"
done

asset=$(sed -nE 's/.*src="(\/assets\/[^"]+\.js)".*/\1/p' "$work/root")
[[ -n "$asset" ]]
curl -fsS --compressed -D "$work/asset-headers" "$origin$asset" -o "$work/asset"
grep -Eqi '^content-type: (application|text)/javascript' "$work/asset-headers"
grep -qi '^cache-control: public, max-age=31536000, immutable' "$work/asset-headers"
grep -qi '^content-encoding: gzip' "$work/asset-headers"
grep -qi '^content-security-policy:' "$work/asset-headers"
[[ "$(curl -sS -o /dev/null -w '%{http_code}' "$origin/assets/missing-Abcd1234.js")" == 404 ]]
[[ "$(curl -sS -o /dev/null -w '%{http_code}' "$origin/_headers")" == 404 ]]
echo "Container HTTP smoke checks passed."

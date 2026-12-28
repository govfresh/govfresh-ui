#!/usr/bin/env bash
# Runs every component browser test in tests/ against govfresh-ui's root,
# served on port 8095. Starts the server if nothing is listening there.
# Screenshots go to $OUT (default: a new temp folder).
# AAA findings warn; AAA=1 makes them fail (plans/wcag-aaa.md).
set -u
cd "$(dirname "$0")/.."
PORT=8095
OUT="${OUT:-$(mktemp -d)}"
started=""
if ! curl -s -o /dev/null "http://127.0.0.1:$PORT/"; then
  python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
  started=$!
  sleep 1
fi
status=0
for t in tests/*/test.py; do
  name=$(basename "$(dirname "$t")")
  echo "== $name"
  python3 "$t" "http://127.0.0.1:$PORT/tests/$name/" "$OUT" || status=1
done
[ -n "$started" ] && kill "$started"
echo "Screenshots: $OUT"
exit $status

#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")"
D=$(mktemp -d)
trap 'rm -rf "$D"' EXIT
PYTHON=${PYTHON:-python3}
run() { "$PYTHON" -B protostar.py --home "$D/state" "$@"; }
# Disposable key for synthetic data only. Real approval happens off-host.
openssl genrsa -out "$D/demo.key" 2048 2>"$D/crypto.log"
openssl rsa -in "$D/demo.key" -pubout -out "$D/demo.pub" 2>>"$D/crypto.log"
run init "packs/${1:-nonprofit}.yaml" "$D/demo.pub"
run compile "$D/wiki"
ID=$(run draft 2026-09 examples/events.json examples/targets.json)
run review "$ID" "$D/review.md"
if run export "$ID" "$D/premature" 2>"$D/error"; then exit 1; fi
grep -q 'Approval required' "$D/error"
printf 'Verified that unsigned export was blocked.\n'
openssl dgst -sha256 -sign "$D/demo.key" -out "$D/review.sig" "$D/review.md"
run approve "$ID" "$D/review.sig"
run export "$ID" "$D/release"
cmp "$D/review.md" "$D/release/report.md"
openssl dgst -sha256 -verify "$D/demo.pub" -signature "$D/release/report.sig" "$D/release/report.md"
run backup "$D/backup.db"
mkdir "$D/restore"
cp "$D/backup.db" "$D/restore/ledger.db"
test "$(run check)" = "$("$PYTHON" -B protostar.py --home "$D/restore" check)"
printf 'Recovered the same ledger from backup.\n\n'
cat "$D/release/report.md"
printf '\n'
run audit

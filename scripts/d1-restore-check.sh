#!/usr/bin/env bash
# Proves that the database can be restored (estate ADR-004 point 7): exports the live D1, loads the export into a throwaway
# local D1 and compares every table's row count. The export goes when the script ends. Reads only; needs the operator's wrangler login.
# Usage: scripts/d1-restore-check.sh
set -euo pipefail
die() { echo "d1-restore-check: $1" >&2; exit 1; }
db=khe-kuul binding=COUNTS tables=(counts locked houses d1_migrations)
cd "$(dirname "$0")/.." || exit 1
wrangler=node_modules/.bin/wrangler
[ -x "$wrangler" ] || die "no wrangler; run npm ci"
umask 077
# wrangler's own log would keep what a failed load prints
export WRANGLER_WRITE_LOGS=false
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

"$wrangler" d1 export "$db" --remote --output "$tmp/export.sql" >"$tmp/log" 2>&1 || { tail -5 "$tmp/log" >&2; die "the export of $db failed"; }
"$wrangler" d1 execute "$binding" --local --persist-to "$tmp/d1" --file "$tmp/export.sql" >"$tmp/log" 2>&1 || die "the export of $db does not load"

# one line per table, "name count"
sql=
for t in "${tables[@]}"; do sql+="${sql:+ UNION ALL }SELECT '$t' AS t, count(*) AS n FROM $t"; done
count() { # count <wrangler d1 execute arguments>
  "$wrangler" d1 execute "$@" --json --command "$sql" \
    | node -e 'for (const r of JSON.parse(require("fs").readFileSync(0, "utf8"))[0].results) console.log(r.t, r.n)'
}
remote=$(count "$db" --remote) || die "cannot count the rows of $db"
restored=$(count "$binding" --local --persist-to "$tmp/d1") || die "cannot count the restored rows"
[ -n "$remote" ] || die "cannot count the rows of $db"
echo "$db:"
echo "$remote"
[ "$remote" = "$restored" ] || { echo "restored:" >&2; echo "$restored" >&2; die "the restored rows differ"; }
echo "restored: the same rows"

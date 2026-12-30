#!/usr/bin/env bash
# The only way out: to kuul-proov.khe.ee, where a change is looked at, or to kuul.khe.ee. The links people have sent are tested before
# it and opened on the site after it. Needs the operator's wrangler login.
# Usage: scripts/deploy.sh proov|live
set -euo pipefail
cd "$(dirname "$0")/.."
die() { echo "deploy: $1" >&2; exit 1; }
case "${1:-}" in
  proov) env=proov db=khe-kuul-proov site=https://kuul-proov.khe.ee ;;
  live) env='' db=khe-kuul site=https://kuul.khe.ee ;;
  *) die "usage: $0 proov|live" ;;
esac
if [ "$1" = live ]; then
  # what is live can be found in the repo
  git fetch -q origin main
  [ -z "$(git status --porcelain)" ] || die "uncommitted changes"
  [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || die "this is not origin/main"
fi
export WRANGLER_SEND_METRICS=false WRANGLER_HIDE_BANNER=true WRANGLER_WRITE_LOGS=false
wrangler=node_modules/.bin/wrangler
# the packages of the lock file, not what an earlier pull left here
npm ci --silent
npx vitest run --silent=true tests/globe-links.test.ts tests/globe-drawn.test.ts tests/globe-short.test.ts
npm run -s build >/dev/null
# the last line of _headers is one of the block for every page
[ "$1" = live ] || printf '  X-Robots-Tag: noindex\n' >>dist/_headers

echo "deploy: the way back:"
"$wrangler" deployments status --env "$env" || [ "$1" = proov ] || die "cannot read which version is live"
"$wrangler" d1 migrations apply "$db" --remote --env "$env"
# a "no" to the question above ends well too
"$wrangler" d1 migrations list "$db" --remote --env "$env" | grep -q "No migrations to apply" || die "the database lacks a migration"
"$wrangler" deploy --env "$env" --message "$(git rev-parse --short HEAD)$([ -z "$(git status --porcelain)" ] || echo ' and uncommitted changes')"
[ -n "${SHORT_LINKS:-}" ] || echo "deploy: no SHORT_LINKS, so only long links are opened"
node scripts/links.mjs "$site" dist

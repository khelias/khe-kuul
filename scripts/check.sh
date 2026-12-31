#!/usr/bin/env bash
# The repo's check, what the commit gate and CI run: lint, types and unit tests beside each other, then the build and the browser tests on it.
# What is given goes to Playwright: CI shares the browser tests among machines with --shard.
set -u
cd "$(dirname "$0")/.." || exit 1
[ -d node_modules ] || { echo "check: run npm ci" >&2; exit 1; }
node -e "process.exit(require('fs').existsSync(require('@playwright/test').chromium.executablePath()) ? 0 : 1)" \
  || { echo "check: run npx playwright install chromium" >&2; exit 1; }

rc=0
logs=$(mktemp -d)
trap 'rm -rf "$logs"' EXIT
scripts_ok() {
  local f
  for f in scripts/*.sh; do bash -n "$f" || return 1; done
  for f in scripts/*.mjs e2e/*.mjs; do node --check "$f" || return 1; done
}
scripts_ok >"$logs/scripts" 2>&1 & scripts=$!
npm run -s lint >"$logs/lint" 2>&1 & lint=$!
npm run -s typecheck >"$logs/typecheck" 2>&1 & typecheck=$!
npm test --silent >"$logs/test" 2>&1 & test=$!
npm run -s build >"$logs/build" 2>&1 & build=$!
for step in scripts lint typecheck test build; do
  wait "${!step}" || { cat "$logs/$step" >&2; echo "check: FAILED: $step" >&2; rc=1; }
done
[ -s dist/index.html ] && [ -s dist/en/index.html ] && [ -s dist/jaga.jpg ] && [ -s dist/lumi-en.jpg ] && [ -s dist/_headers ] || { echo "check: FAILED: the build lacks its files" >&2; rc=1; }
[ "$rc" -eq 0 ] || exit 1

npm run -s test:e2e -- "$@" || { echo "check: FAILED: browser tests" >&2; exit 1; }
echo "check: all passed"

#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p dist
node cli.mjs >dist/regional.json
node cli.mjs regional.json >dist/from-file.json
cmp dist/regional.json dist/from-file.json
node cli.mjs --verify dist/regional.json
node tests/core.mjs
if node cli.mjs --verify tests/damaged.json >dist/negative.log 2>&1;then
  echo "Accepted damaged tour" >&2
  exit 1
fi
grep -F 'Report differs from replay' dist/negative.log
if [ "${ORACLE:-1}" = 1 ];then
  python3 -B tests/oracle.py >dist/oracle.json
  cat dist/oracle.json
fi
if [ "${BENCH:-0}" = 1 ];then
  node tests/bench.mjs >dist/bench.json
  cat dist/bench.json
fi
if [ "${BROWSER:-0}" = 1 ];then node tests/browser.mjs;fi

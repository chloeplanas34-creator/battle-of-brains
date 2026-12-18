#!/bin/bash
# usage: shot.sh <auto-param> <outfile> [budget_ms] [w] [h]
E="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
rm -rf /tmp/edgeprof
timeout 120 "$E" --headless=new --disable-gpu --no-first-run --hide-scrollbars --user-data-dir="$(cygpath -w /tmp/edgeprof)" --window-size=${4:-1280},${5:-800} --virtual-time-budget=${3:-3000} --screenshot="$(cygpath -w $2)" "http://localhost:8765/index.html?auto=$1&acc=${ACC:-0.9}&hold=${HOLD:-}" 2>/dev/null >/dev/null

#!/bin/bash
E="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
rm -rf /tmp/edgeprof
timeout 170 "$E" --headless=new --disable-gpu --no-first-run --user-data-dir="$(cygpath -w /tmp/edgeprof)" --virtual-time-budget=${3:-200000} --dump-dom "http://localhost:8765/index.html?auto=$1&acc=$2" 2>/dev/null > /tmp/out_$1.html
echo "== $1 (size $(wc -c </tmp/out_$1.html))"
grep -o 'DONE[^<]*' /tmp/out_$1.html; grep -o 'types vus[^<]*' /tmp/out_$1.html; grep -o 'xp=[^<]*' /tmp/out_$1.html
grep -A8 -o '<pre id="errlog"[^>]*>[^<]*' /tmp/out_$1.html

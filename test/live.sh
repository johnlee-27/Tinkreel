#!/bin/bash
# Starts the whole site on this machine with the sample projects in it. Usage: bash test/live.sh [seconds to wait for the pictures]
# The pictures are cut from the real reels, so that part needs the internet. Stop it with: kill $(cat /tmp/serve.pid)
cd "$(dirname "$0")/.."; DATA=${TINKREEL_DATA:-test/sample.json}; H='content-type: application/json'; S=localhost:8787/api
[ -f /tmp/serve.pid ] && kill "$(cat /tmp/serve.pid)" 2>/dev/null; sleep .3
node test/serve.mjs "$DATA" > /tmp/serve.log 2>&1 & echo $! > /tmp/serve.pid; sleep 1.5
python3 - "$DATA" <<'P'
import json, sys; docs = json.load(open(sys.argv[1]))['docs']; [v.pop('cover', None) for v in docs.values()]; json.dump({'code': 'test-code', 'docs': docs}, open('/tmp/sd4.json', 'w'))
P
curl -s -H "$H" -d @/tmp/sd4.json $S/seed | head -c 20; curl -s localhost:8787/test/pack; rm -f /tmp/cj
curl -s -c /tmp/cj -H "$H" -d '{"name":"Swarit","email":"test@example.com","password":"lamington1","code":"test-code"}' $S/signup | head -c 40
curl -s -b /tmp/cj -H "$H" -d '{}' $S/thumbs; sleep "${1:-22}"
curl -s -b /tmp/cj "$S/state?rev=0" | python3 -c "
import json, sys; [print(k, v.get('thumb'), v.get('thumbBy'), v.get('thumbTry')) for k, v in json.load(sys.stdin)['docs'].items() if k.startswith('ideas')]"

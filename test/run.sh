#!/bin/bash
# Every check in one go. The page test needs Google Chrome and: pip install playwright
set -e; cd "$(dirname "$0")/.."
node test/check.mjs; node test/levels.mjs; node test/crew.mjs; node test/security.mjs; node test/alerts.mjs; node test/review.mjs; node test/make.mjs; node test/tinker.mjs; node test/past.mjs; node test/make/boards.mjs; node test/make/cases.mjs
bash test/live.sh 20; python3 test/all.py
bash test/live.sh 20; python3 test/crew.py; bash test/live.sh 2; python3 test/hostile.py; bash test/live.sh 3; python3 test/phone.py; bash test/live.sh 3; python3 test/past.py; kill "$(cat /tmp/serve.pid)"

#!/bin/bash
# Every check in one go. The page test needs Google Chrome and: pip install playwright
set -e; cd "$(dirname "$0")/.."
node test/check.mjs; node test/review.mjs; node test/make.mjs; node test/tinker.mjs; node test/make/boards.mjs; node test/make/cases.mjs
bash test/live.sh 20; python3 test/all.py; kill "$(cat /tmp/serve.pid)"

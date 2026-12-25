#!/bin/bash
# Copies only what the site needs, then sends it to Netlify. Usage: bash tools/release.sh "<proxy path>"
set -e; cd "$(dirname "$0")/.."; node tools/stamp.mjs; OUT=$(mktemp -d); cp -r README.md package.json package-lock.json netlify.toml .gitignore netlify public "$OUT/"; cd "$OUT"; du -sh .
timeout 560 npx -y @netlify/mcp@latest --site-id 1ba91707-cc95-4dd8-9205-d75a9b59d53a --proxy-path "$1"

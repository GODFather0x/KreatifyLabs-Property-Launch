#!/usr/bin/env bash
# Builds the static copy for GitHub Pages into ./out.
# The enquiry route handler cannot be exported, so it is set aside for this build and put back afterwards.
set -euo pipefail
cd "$(dirname "$0")/.."
hold="$(mktemp -d)"
mv app/api "$hold/api"
trap 'mv "$hold/api" app/api' EXIT
PAGES=1 npx next build
touch out/.nojekyll

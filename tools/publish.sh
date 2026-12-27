#!/bin/sh
# Puts build/web-mobile on GitHub Pages (branch gh-pages).  Usage: sh tools/publish.sh
set -e
cd "$(dirname "$0")/.."
[ -f build/web-mobile/404.html ] || { echo "Run sh tools/build.sh first"; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "Commit your changes first"; exit 1; }
export GIT_INDEX_FILE="$(pwd)/.git/pages-index"
rm -f "$GIT_INDEX_FILE"
git --work-tree=build/web-mobile add -A -f .
commit=$(git commit-tree "$(git write-tree)" -m "Web build of $(git rev-parse --short HEAD)")
rm -f "$GIT_INDEX_FILE"
git push -f origin "$commit:refs/heads/gh-pages"

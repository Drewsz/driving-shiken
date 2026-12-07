#!/usr/bin/env bash
# Build locally and publish straight to GitHub Pages (the gh-pages branch). No CI involved.
# Usage: npm run deploy
set -euo pipefail
cd "$(dirname "$0")/.."

REMOTE="$(git remote get-url origin)"
REPO_NAME="$(basename -s .git "$REMOTE")"
OWNER="$(printf '%s' "$REMOTE" | sed -E 's#.*[:/]([^/]+)/[^/]+$#\1#')"
SHA="$(git rev-parse --short HEAD)"
NAME="$(git config user.name)"
EMAIL="$(git config user.email)"

if [ -n "$(git status --porcelain)" ]; then
  echo "note: uncommitted changes are included in this deploy" >&2
fi

npm test
BASE_PATH="/${REPO_NAME}/" npm run build
touch dist/.nojekyll

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp -R dist/. "$TMP/"
git -C "$TMP" init -q -b gh-pages
git -C "$TMP" add -A
git -C "$TMP" -c user.name="$NAME" -c user.email="$EMAIL" commit -q -m "Deploy ${SHA}"
git -C "$TMP" push -q -f "$REMOTE" gh-pages

echo "Deployed ${SHA} → https://$(printf '%s' "$OWNER" | tr '[:upper:]' '[:lower:]').github.io/${REPO_NAME}/"

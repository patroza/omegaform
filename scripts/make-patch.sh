#!/usr/bin/env bash
# The patch of @omega-effect/form from a packed `shop` build. Usage: make-patch.sh <shop.tgz> <new folder>
# Writes <folder>/patch. Lines where only blanks differ stay as they were published, so no line ends in a blank.
set -euo pipefail
version=0.5.1
mkdir -p "$2"
to=$(realpath "$2")
mkdir "$to/a" "$to/b" "$to/published"
npm pack "@omega-effect/form@$version" --silent --pack-destination "$to/published" > /dev/null
tar xzf "$to"/published/*.tgz -C "$to/a" --strip-components=1
tar xzf "$1" -C "$to/b" --strip-components=1
find "$to/b/dist" -type f -exec sed -i 's/[[:blank:]]*$//' {} +
# Only what runs, without the README and the skill.
{ git -C "$to" diff --no-index --no-color --no-ext-diff -w -U0 a/dist b/dist || true; } |
  sed -E '/^(diff --git|---|\+\+\+) /{s# a/a/# a/#g;s# b/b/# b/#g;s# a/b/# a/#g;s# b/a/# b/#g}' > "$to/patch"

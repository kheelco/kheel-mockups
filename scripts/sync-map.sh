#!/usr/bin/env bash
# The interaction-map renderer (interaction-map.js) is edited in one place — mockup-map/assets/ — and copied into
# every other skill that uses it, since each skill must stand alone. Run after changing the renderer.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
skills="$root/plugins/kheel-mockup/skills"
src="$skills/mockup-map/assets/interaction-map.js"
for file in "$skills"/*/assets/interaction-map.js; do
  [[ "$file" == "$src" ]] && continue
  cp "$src" "$file"
  echo "✓ $(basename "$(dirname "$(dirname "$file")")")"
done

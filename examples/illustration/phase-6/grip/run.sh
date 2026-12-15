#!/usr/bin/env bash
set -euo pipefail
if [[ $# != 1 ]]; then echo 'Supply a new output directory' >&2; exit 1; fi
mkdir "$1"
out="$(cd "$1" && pwd)"
fixture="$(cd "$(dirname "$0")" && pwd)"
portrait="$fixture/../portrait"
export SVG_AGENT_DIR="$(cd "$fixture/../../../.." && pwd)"
cd "$SVG_AGENT_DIR"
node --import tsx "$portrait/draw.mjs" phase6 "$out/original" 2
node "$fixture/assemble.mjs" "$out/original.svg" "$out"
node --import tsx cli.ts illustration grip "$out/art.svg" --guide "$fixture/guide.json" --out "$out/study"
mkdir "$out/source"
cp "$portrait"/{motion,shot,exposures}.json "$out/source/"
node "$portrait/motion-art.mjs" "$out/art.svg" "$out/source/art.svg"
film="$SVG_AGENT_DIR/skills/svg-agent-direct/scripts/film.sh"
"$film" shot build "$out/source" "$out/built"
"$film" render "$out/built/film.json" "$out/movie" --fresh-svg

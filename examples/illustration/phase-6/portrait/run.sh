#!/usr/bin/env bash
set -euo pipefail
if [[ $# != 1 ]]; then echo "Supply a new output directory" >&2; exit 1; fi
mkdir "$1"
O="$(cd "$1" && pwd)"
P="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$P/../../../.." && pwd)"
cd "$ROOT"
for mode in m72 phase6; do
  ref=86d3935
  if [[ $mode = phase6 ]]; then ref=1287491; fi
  mkdir "$O/$ref"
  git archive "$ref" -- src package.json tsconfig.json | tar -x -C "$O/$ref"
  ln -s "$ROOT/node_modules" "$O/$ref/node_modules"
  (cd "$O/$ref" && node --import tsx "$P/draw.mjs" "$mode" "$O/$mode" 2)
done
node --import tsx scripts/portrait-trial.mts "$O"
mkdir "$O/source"
cp "$P"/{exposures,motion,shot}.json "$O/source/"
node "$P/motion-art.mjs" "$O/phase6.svg" "$O/source/art.svg"
export SVG_AGENT_DIR="$ROOT"
F="$ROOT/skills/svg-agent-direct/scripts/film.sh"
"$F" shot build "$O/source" "$O/built"
"$F" render "$O/built/film.json" "$O/movie" --fresh-svg
node "$P/viewer.mjs" "$O"

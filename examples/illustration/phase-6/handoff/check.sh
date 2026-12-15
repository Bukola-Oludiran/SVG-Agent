#!/usr/bin/env bash
set -euo pipefail
H="$(cd "$(dirname "$0")" && pwd)"
export SVG_AGENT_DIR="${SVG_AGENT_DIR:-$HOME/Code/SVG-Agent}"
S="${S:-$HOME/.codex/skills}"
F="$S/svg-agent-direct/scripts/film.sh"
A="$S/svg-agent-animate/scripts"
R="$S/svg-agent-rig/scripts/rig.sh"
for tool in "$F" "$A/animate.sh" "$R" "$S/svg-agent-draw/draw.sh"; do "$tool" --version; done
[[ ! -e source && ! -e edit.json ]] || { echo "Start in an empty directory" >&2; exit 1; }
cp -R "$H/source" .
cp "$H/edit.json" .
"$S/svg-agent-draw/draw.sh" "$SVG_AGENT_DIR/examples/illustration/phase-6/gestures.xml" nib 600
"$R" --inspect "$PWD/source/art.svg" > inspect.json
"$F" shot build source original
"$F" validate original/film.json
"$A/animate.sh" original/project.json - poses --duration 2 --frames 9 --size 384
"$A/events.sh" original/project.json - source/events.json contacts 512
"$F" capture original/film.json stills --frames 0,5,6,7,18,30,47 --fresh-svg
"$F" shot revise original edit.json revision
"$F" validate revision/film.json
"$A/events.sh" revision/project.json - source/events.json revised-contacts 512
"$F" capture revision/film.json revised-stills --frames 0,8,9,10,21,33,47 --fresh-svg
"$F" render revision/film.json movie --fresh-svg
"$F" package revision/film.json player
for f in inspect.json nib/{ir.json,out.svg,out.png,thumb.png} {original,revision}/{project.json,art.svg,motion.json,record.json,film.json} poses/{frames.png,onion.png} {contacts,revised-contacts}/{events.png,report.json} {stills,revised-stills}/{frames.png,manifest.json} movie/study.mp4 player/{film.html,player.js}; do
  [[ -s "$f" ]] || { echo "Missing $f" >&2; exit 1; }
done

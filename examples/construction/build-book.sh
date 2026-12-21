#!/usr/bin/env bash
# Build from an existing set of the eleven completed SkillOpt runs.
# Run from the project root with bash and a fresh output directory.
set -euo pipefail
C=examples/construction
D="$C/direction"
F="$C/figure"
T="$C/training"
root="${1:?Choose a new working directory}"
runs="${2:?Give the completed replay directory}"
if [[ -e "$root" ]]; then echo "Keep existing folder $root. Choose a new one." >&2; exit 1; fi
for id in action depth ink cues heads profiles turns ears jaw sweep shoulder
do
  if [[ ! -f "$runs/$id/results.json" ]]; then echo "Missing $id results." >&2; exit 1; fi
done
kit="$root/Action and Ink"
P="$kit/Studies"
H="$root/head"
R="$root/figure"
mkdir -p "$P"
ts() { node --import tsx "$@"; }
ts "$F/verify-motion.mts" "$root/motion.json"
python3 "$T/evidence.py" "$runs" "$root/motion.json" "$kit"
ts "$C/index-methods.mts" "$kit/Methods"
ts "$C/lab/build.mts" "$kit"
ts "$F/build.mts" "$kit"
ts "$D/render.mts" "$H"
ts "$D/plates.mts" "$H" "$P"
ts "$D/core-plate.mts" "$P"
for name in slant skull hinge
do ts "$D/$name-plate.mts" "$H" "$P"; done
ts "$D/build.mts" "$H" "$kit" "$runs/turns/results.json"
ts "$F/render.mts" "$R"
for name in neck body basin lift arc slice compare arm leg hands
do ts "$F/$name-plate.mts" "$R" "$P"; done
ts "$F/clock.mts" "$kit/The Clock Key"
ts "$F/clock-plate.mts" "$kit/The Clock Key" "$P"
project() {
  local name="$1"
  shift
  ts cli.ts construct draw "$@" --out "$kit/Editable/$name"
}
project '36' "$H/36.json"
project Mouth oru-mouth --step dental-arch
project Ear oru-ear --step ear-map
project 'Fitted ear' "$H/ear-fit-R90.json"
project Profile oru-profile --step profile-map
project Skull oru-profile --step skull-map
project Jaw oru-profile --step jaw-map
project 'Open jaw' "$H/laugh-R90.json" --step jaw-map
project 'Mouth core' oru-mouth --step mouth-core
project Neck oru-neck --step neck-map
project Female adult-female --step torso-map
project Male adult-male --step torso-map
project Pelvis pelvic-basin --step pelvis-map
project 'Raised arm' raised-arm --step shoulder-map
project 'Forward reach' arm-forward --step shoulder-map
project Overhead overhead --step contour
project Elbow forearm-roll --step arm-map
project Knee knee-bend --step leg-map
project Hand palm-arc --step hand-map
project Foot foot-base --step foot-map
project Drive thrust --action drive --strength 0.72 --step depth
project Finish rebound --step finish
project 'Clock key' key-flight
ts "$F/book.mts" "$kit"
echo "Open $kit/Start Here.html"


#!/usr/bin/env bash
# From SVG Agent, use bash examples/construction/training/direction/replay.sh <empty root> [ink|depth|action|cues|heads|profiles|turns|ears|jaw|sweep|shoulder]
set -euo pipefail
: "${SKILLOPT_DIR:?Set SKILLOPT_DIR to the Microsoft SkillOpt repository root}"
root="${1:?Supply a new directory for the runs}"
dir="$(cd "$(dirname "$0")" && pwd)"
mode="${2:-all}"
case "$mode" in
  all|action|depth|ink|cues|heads|profiles|turns|ears|jaw|sweep|shoulder) ;;
  *) echo 'Use all, action, depth, ink, cues, heads, profiles, turns, ears, jaw, sweep or shoulder' >&2; exit 1 ;;
esac
export PYTHONDONTWRITEBYTECODE=1
for id in action depth ink cues heads profiles turns ears jaw sweep shoulder
do
  if [[ "$mode" != all && "$mode" != "$id" ]]; then continue; fi
  out="$root/$id"
  if [[ -e "$out" ]]; then echo "Keep existing run $out. Choose a new folder." >&2; exit 1; fi
  mkdir -p "$out"
  if [[ "$id" == profiles || "$id" == turns || "$id" == ears || "$id" == jaw || "$id" == sweep || "$id" == shoulder ]]; then
    sub="$dir/../heads/$id"
    if [[ "$id" == shoulder ]]; then sub="$dir/../figure/shoulder"; fi
    task="measure"
    if [[ "$id" == profiles ]]; then task="mark"; fi
    if [[ "$id" == ears ]]; then task="samples"; fi
    node --import tsx "$sub/$task.mts" train "$out"
    python3 "$sub/fit.py" "$out"
    node --import tsx "$sub/$task.mts" test "$out"
    python3 "$sub/fit.py" "$out" --report
    node --import tsx "$sub/verify.mts" "$out"
    continue
  fi
  if [[ "$id" == heads ]]; then
    node --import tsx "$dir/../heads/cases.mts" train "$out"
    python3 "$dir/../heads/learn.py" "$out"
    node --import tsx "$dir/../heads/cases.mts" test "$out"
    python3 "$dir/../heads/learn.py" "$out" --report
    continue
  fi
  if [[ "$id" == cues ]]; then
    node --import tsx "$dir/route.mts" train "$out"
    python3 "$dir/../methods/optimize.py" "$out"
    node --import tsx "$dir/route.mts" test "$out"
    continue
  fi
  for split in train validation test
  do
    case "$id" in
      action)
        node --import tsx "$dir/measure.mts" "$split" "$out"
        ;;
      depth)
        node --import tsx "$dir/measure-depth.mts" "$split" "$out"
        node --import tsx "$dir/shapes.mts" "$split" "$out"
        ;;
      ink)
        node --import tsx "$dir/press.mts" "$split" "$out"
        python3 "$dir/proof.py" "$split" "$out"
        ;;
    esac
    if [[ "$split" == validation ]]; then
      if [[ "$id" == depth ]]; then python3 "$dir/depth.py" "$out"
      else python3 "$dir/train.py" "$out"; fi
    fi
  done
  if [[ "$id" == depth ]]; then python3 "$dir/depth.py" "$out" --report
  else python3 "$dir/evaluate.py" "$out"; fi
done

#!/usr/bin/env bash
set -euo pipefail
skill_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
repo_candidate="$(cd -- "$skill_dir/../.." && pwd)"
if [[ -z "${SVG_AGENT_DIR:-}" ]]; then
  if [[ -f "$repo_candidate/scripts/film-agent.mts" ]]; then SVG_AGENT_DIR="$repo_candidate"; else SVG_AGENT_DIR="$HOME/Code/SVG-Agent"; fi
fi
export SVG_AGENT_DIR
loader="$SVG_AGENT_DIR/node_modules/tsx/dist/loader.mjs"
if [[ ! -f "$loader" ]]; then echo "Set SVG_AGENT_DIR to a checkout with npm ci dependencies." >&2; exit 1; fi
if [[ "${1:-}" == systems ]]; then
  shift
  exec node --import "$loader" "$skill_dir/scripts/systems.mjs" "$@"
fi
if [[ "${1:-}" == --version ]]; then
  exec node "$SVG_AGENT_DIR/scripts/rehearsal/skills.mjs" "$skill_dir/.."
fi
if [[ "${1:-}" == study ]]; then
  shift
  exec node --import "$loader" "$skill_dir/scripts/study.mjs" "$@"
fi
if [[ "${1:-}" == head ]]; then
  shift
  exec node --import "$loader" "$skill_dir/scripts/head.mjs" "$@"
fi
if [[ "${1:-}" == eyes ]]; then
  shift
  exec node --import "$loader" "$skill_dir/scripts/eyes.mjs" "$@"
fi
if [[ "${1:-}" == construct ]]; then
  exec node --import "$loader" "$SVG_AGENT_DIR/cli.ts" "$@"
fi
if [[ "${1:-}" == rehearsal ]]; then
  shift
  exec node --import "$loader" "$SVG_AGENT_DIR/scripts/rehearsal/cli.mts" "$@"
fi
if [[ "${1:-}" == model ]]; then
  shift
  exec node --import "$loader" "$SVG_AGENT_DIR/scripts/model/sheet.mts" "$@"
fi
exec node --import "$loader" "$skill_dir/draw.mts" "$@"

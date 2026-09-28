#!/usr/bin/env bash
set -euo pipefail
skill_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
repo_candidate="$(cd -- "$skill_dir/../../.." && pwd)"
if [[ -z "${SVG_AGENT_DIR:-}" ]]; then
  if [[ -f "$repo_candidate/scripts/film-agent.mts" ]]; then SVG_AGENT_DIR="$repo_candidate"; else SVG_AGENT_DIR="$HOME/Code/SVG-Agent"; fi
fi
if [[ ! -f "$SVG_AGENT_DIR/scripts/film-agent.mts" || ! -d "$SVG_AGENT_DIR/node_modules/tsx" ]]; then printf '%s\n' 'Set SVG_AGENT_DIR to an installed SVG-Agent checkout with film tools.' >&2; exit 1; fi
exec node --import "$SVG_AGENT_DIR/node_modules/tsx/dist/loader.mjs" "$SVG_AGENT_DIR/scripts/film-agent.mts" "$@"

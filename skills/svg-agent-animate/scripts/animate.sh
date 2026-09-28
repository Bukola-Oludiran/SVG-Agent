#!/usr/bin/env bash
set -euo pipefail
skill_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
repo_candidate="$(cd -- "$skill_dir/../../.." && pwd)"
if [[ -z "${SVG_AGENT_DIR:-}" ]]; then
  if [[ -f "$repo_candidate/scripts/motion-agent.mts" ]]; then SVG_AGENT_DIR="$repo_candidate"; else SVG_AGENT_DIR="$HOME/Code/SVG-Agent"; fi
fi
if [[ ! -x "$SVG_AGENT_DIR/node_modules/.bin/tsx" ]]; then printf '%s\n' 'SVG-Agent dependencies are missing; set SVG_AGENT_DIR to an installed checkout.' >&2; exit 1; fi
mode=capture
if [[ "${1:-}" == '--inspect' ]]; then mode=inspect; shift; fi
exec "$SVG_AGENT_DIR/node_modules/.bin/tsx" "$SVG_AGENT_DIR/scripts/motion-agent.mts" "$mode" "$@"

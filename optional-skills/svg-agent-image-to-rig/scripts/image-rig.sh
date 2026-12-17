#!/usr/bin/env bash
set -euo pipefail
skill="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
repo="$(cd -- "${SVG_AGENT_DIR:-$skill/../..}" && pwd -P)"
if [[ ! -f "$repo/scripts/image-rig/cli.mjs" ]]; then
  echo 'Set SVG_AGENT_DIR to the SVG-Agent checkout with image intake.' >&2
  exit 1
fi
# The existing PNG decoder is a native addon. No provider or subprocess is needed.
permissions=(--permission --allow-addons --allow-fs-read='*')
root="$repo/out/image-to-rig"
case "${1:-}" in
  init|reserve|ingest|accept|trace|parts|repair|bind|perform)
    if [[ ! -e "$repo/out" ]]; then permissions+=(--allow-fs-write="$repo/out"); fi
    permissions+=(--allow-fs-write="$root" --allow-fs-write="$root/*")
    ;;
esac
exec node "${permissions[@]}" "$repo/scripts/image-rig/cli.mjs" "$skill" "$@"

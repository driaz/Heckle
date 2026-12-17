#!/bin/sh
# Run the repository's character build with a clean scene and no UI.
set -eu
cd "$(dirname "$0")/.."
case "${1:-}" in
  "") script=build.py ;;
  rusty) script=rusty.py ;;
  *) echo "Usage: $0 [rusty]" >&2; exit 2 ;;
esac
exec /Applications/Blender.app/Contents/MacOS/Blender \
  --background --factory-startup --disable-autoexec --python-exit-code 1 \
  --python "$PWD/tools/character/$script"

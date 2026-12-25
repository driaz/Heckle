#!/bin/sh
# Run the repository's character build with a clean scene and no UI.
set -eu
cd "$(dirname "$0")/.."
case "${1:-}" in
  "") script=tools/character/build.py ;;
  rusty) script=tools/character/rusty.py ;;
  tiny) script=characters/tiny.py ;;
  *) echo "Usage: $0 [rusty|tiny]" >&2; exit 2 ;;
esac
exec /Applications/Blender.app/Contents/MacOS/Blender \
  --background --factory-startup --disable-autoexec --python-exit-code 1 \
  --python "$PWD/$script"

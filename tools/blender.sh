#!/bin/sh
# Run the repository's character build with a clean scene and no UI.
set -eu
cd "$(dirname "$0")/.."
exec /Applications/Blender.app/Contents/MacOS/Blender \
  --background --factory-startup --disable-autoexec --python-exit-code 1 \
  --python "$PWD/tools/character/build.py"

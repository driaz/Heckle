# Session 3 • Main character

## Reading the character before building

I read the turnaround as a young, alert, red panda-like adventurer. The
portrait gives the warm apricot coat, hazel-green eyes and cheeky expression.
For the mesh I will use the sheet's closed smile, open hands and neutral
A-pose. Measuring up from the sole on the 670-pixel figure gives these
landmarks.

| Landmark | Height in sheet pixels |
| --- | ---: |
| Boot cuff | 140 |
| Crotch | 232 |
| Wrist | 325 |
| Shoulder | 409 |
| Chin | 435 |
| Eye centre | 521 |
| Crown | 612 |
| Ear tip | 670 |

The head with its cheek fans spans about 255 pixels, twice the hips.
The large tapered ears lean out, with dark rims and warm, inset centres.
The muzzle projects well ahead of the eyes. The small nose sits between
two pads over a round chin. The brows lift at the outside. A swept crest
breaks the crown. The slim pear-shaped body narrows beneath the scarf.
The arms descend about 42 degrees, and the legs splay into wide red boots.
The heavy tail scoops down behind the hips and then turns up, broadening
toward the striped brush. The front drawing swings the tail left while the
back centres it. I will favour a visible sweep in the front and oblique views.

I will model the ears, limbs, four-digit gloves and tail as separate parts.
The eye domes, lids, brows, nose, cheek locks, crest, scarf folds and knot,
leather cuffs, hardware, boot panels and tread will carry the silhouette.
Painted markings will define the eye masks, muzzle, ear colours, belly,
tail bands and iris details. I will follow the direction of the coat with
fine streaks and broken colour boundaries in UV space, reserving geometry
for larger locks and keeping individual hairs out of the triangle budget.

## Build and viewer

Created `codex/char-63` from the fetched `origin/main` at `57a73b7`.
The headless wrapper is in its own commit. With Blender installed in
Applications, run `./tools/blender.sh` from the repository root. The build
starts with an empty scene and creates `assets/character/main_char.glb`
and `assets/character/coat.jpg`. Both are ignored. The GLB includes the
JPEG, so it needs no external files. The script also writes timestamped
front, three-quarter, side and rear PNGs and a combined JPEG to `shots/`.
I used Blender 5.2.3 LTS. The initial build started without an assets directory.

The character is 1.8 world units tall, soles at zero, facing positive Z
in Three.js. Each arm, leg, boot, glove and ear has its own mesh, as
does the tail. The atlas uses directional noise, masks and nested colour
fields. Small tapered locks sample the underlying UVs along the brush and
body. Their normals follow the coat. There is no skeleton or animation.

Start the local server with `./tools/dev.sh` and open `/char-63.html`.
Drag to orbit, right-drag to pan, scroll to zoom and double-click to reset.
Append `?capture` to save a fresh JPEG through the existing dev middleware.
The viewer uses World 63's perspective start island, sky, lights and
postprocessing. I rotated the light directions for the opening angle
and let the turf cast the island shadows without the underlying masonry.
The level, player and narrator paths are untouched. The Blockfield notes
and asset directory were absent from this checkout. I used the World 63
session notes and its scene implementation.

## Render checks

I compared all four fixed cameras with the sheet after each build. The
first front view had oversized cream ear centres and a thick eye rim.
The oblique view showed closed fingers and the profile exposed a boot
stripe buried under the upper. The rear view showed a smooth brush.
I narrowed the ear markings, refined the eyes, spread the fingers,
reshaped the boot trim and added short fur clumps. The second set showed
small dark marks on the belly and gaps in the trim. The third set has
smoother coat lighting and continuous trim. The final JPEG uses linear
compositing to match the colour of the individual views.

The large tail swings left in the front view, so the rear view is more
asymmetric than the drawing. The cheek locks and forelock are more angular
than the individual hairs in the reference. The turnaround's soft shadow
fade also reaches the outside edge of the far boot in the oblique view.
The viewer uses a fixed painted sky behind the orbiting 3D scene.

| Measurement | Result |
| --- | ---: |
| GLB | 2,086,084 bytes |
| Character | 44,828 triangles across 16 meshes and 22 primitives |
| Embedded colour atlas | 1 JPEG, 2048 × 2048, 919,634 bytes |
| Viewer geometry including character | 533,097 triangles |
| Viewer first frame including shadows and postprocessing | 966,734 submitted triangles, 257 calls |

Verified the embedded JPEG against the generated file, checked finite
positions, unit normals, UV bounds and index ranges, and confirmed there
are no external GLB resources. The viewer's import graph covers only
Three.js and the local character and World 63 modules. ESLint passed
for the viewer. Synthetic pointer and wheel events in Node exercised
orbit, pan, zoom, redraw and reset. The dev page saved the final frame
after reopening the capture URL. Both selected files were copied without
re-encoding and verified with `cmp`.

- [Orthographic turnaround](../../../shots/char-turnaround.jpg) at 2640 × 1000
- [Start island viewer](../../../shots/char-viewer.jpg) at 1672 × 941

## Commands outside the sandbox

Each invocation requires separate owner approval under AGENTS.md.

- `git fetch origin`
- `git checkout -b codex/char-63 origin/main`
- `git add -- tools/blender.sh`
- `git commit -m "Run the character build through a headless Blender wrapper" -- tools/blender.sh`
- `./tools/blender.sh` three times, each building the GLB and rendering all four views
- `./tools/dev.sh` once, stopped with Ctrl-C after captures. Vite selected port 5174 because 5173 was occupied.
- `open 'http://localhost:5174/char-63.html?capture'` twice
- `git add -- .gitignore char-63.html src/character/viewer.js tools/character docs/sessions/codex/char-63.md shots/char-turnaround.jpg shots/char-viewer.jpg`
- `git commit -m "Build the textured A-pose character and standalone start island viewer"`
- `git push -u origin codex/char-63`

No firewall or sandbox denials. No dependencies changed or production
build ran. The pre-existing untracked dev script was left alone.

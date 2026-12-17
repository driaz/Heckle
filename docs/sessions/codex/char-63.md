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

## Second pass • comparison before edits

I compared the first committed viewer and turnaround with both the action
portrait and the A-pose sheet. Ranked by what I noticed most at full frame:

1. The head silhouette has hard cuts. The crest ends in broad wedges, the
   cheek locks form straight rows and the ear rims are thin and smooth.
   The reference has a common flow from each broad mass into smaller hairs.
2. The shoulder, hip and cuff heights roughly match the sheet. The straight
   arms and calves, narrow palms and square toe boxes make the model feel
   lighter and taller, especially in the viewer. Increase volume around
   those landmarks and leave room between the legs.
3. The coat loses depth in the viewer, especially in shadow. I checked the
   original GLB. It contains the colour atlas and vertex normals, but no
   tangent-space relief. The fur, leather and fabric share one roughness.
4. The brush bends into a blunt end. From the rear its last stripe closes
   around a pale circle. The portrait carries the hair over a rounded
   turn and out to a loose edge. The side view also needs a gentler arc.
5. The eyes bulge in profile, the smile is heavily drawn and the scarf
   is stiff under the chin. The portrait has an open mouth, but the
   turnaround sets the neutral expression for this static model.

### Changes and checks

Kept the A-pose, joint heights and viewer camera. I gave the upper arms,
forearms and calves more taper, filled out the palms and fingers, and
enlarged the boots around the ankle with a wider forefoot and a curved
toe spring. The lids now follow shallower eyes. The nose has a tighter
highlight, the mouth a lighter line, and the kerchief has deeper folds.
I kept the neutral smile. The gloves and boots have their own material.

I reviewed three fresh sets of four orthographic views and the matching
viewer captures. The first pass showed a narrow ring around the end of
the brush. Moving the band cleaned up the colour but extending the tip
left a corner in profile. The final brush uses a hemispherical end with
longer hairs sweeping over the turn. The front and three-quarter views
show a fuller stance, curled crest and thicker ear rims. In profile the
orange cheek ruff now grows out of one continuous surface, removing the
seams between the original clumps. The back shows the change in direction
of the coat at the nape. The tail still swings farther to one side than
in the rear drawing. The cream cheek locks are more regular than in the
portrait, and the individual hairs at the silhouette are coarser.

The colour and relief share the same directional fibre fields. The GLB
carries the normal map on the coat and leather. Three.js filters both
maps anisotropically where available. Under the same world lights the
belly, forearms and brush show more strand detail. The viewer's lawn
continues to cast shadows. I omitted the underlying sod from that pass
to keep the first frame within budget. No changes to the world, game,
player or narrator modules.

| Final measurement | Result |
| --- | ---: |
| GLB | 10,374,484 bytes |
| Character | 76,280 triangles, 16 meshes, 23 primitives |
| Colour | 2048 × 2048 JPEG, 870,254 bytes |
| Tangent-space normals | 2048 × 2048 PNG, 6,831,228 bytes |
| Viewer geometry including character | 564,549 triangles |
| First frame with shadows and postprocessing | 978,278 submitted triangles, 258 calls |

The same wrapper rebuilds all three ignored files. I checked the material
bindings and verified both embedded images byte for byte against the
generated files. The mesh has finite attributes, unit normals, valid UVs
and indices, and no animation or skin. The selected frames are unchanged
copies of the final [turnaround](../../../shots/char-turnaround.jpg)
at 2928 × 1040 and [viewer](../../../shots/char-viewer.jpg) at 1672 × 941.
ESLint and the Git whitespace check passed.

### Second pass commands outside the sandbox

- `./tools/blender.sh` three times, with four views per invocation
- `./tools/dev.sh` on port 5174, stopped with Ctrl-C
- `open 'http://localhost:5174/char-63.html?capture'` once. The dev page reloaded when the GLB changed.
- `git add -- docs/sessions/codex/char-63.md shots/char-turnaround.jpg shots/char-viewer.jpg src/character/viewer.js tools/character`
- `git commit -m "Soften the character silhouette and carry directional fur relief into the GLB"`
- `git push origin codex/char-63`

Each invocation requires separate approval. No firewall or sandbox denials.

## Rusty • Meshy rig repair

Run `./tools/blender.sh rusty` to rebuild the ignored
`assets/character/rusty.glb` directly from the animated GLB in `ref/meshy/`.
The wrapper with no arguments still builds the static character. This
repair targets the supplied skeleton, bind pose, mesh islands and four
clips. It uses Blender 5.2.3 LTS and its bundled Python modules.

Added six connected tail bones under the hips. A blend along the curved
tail guide replaces arm, pinky and thigh influences. The brush follows
hip motion with a delayed swing in each clip. The head and both eye
shells now move together. Repainted the neck transition, scarf, gloves,
wrist straps and boots. Finger curl comes from the proximal finger joints
with reduced influence so the glove tips stay together. The distal
finger tracks and their names remain, with less independent articulation.

The first rear run review showed the trailing boot passing through the
brush. Baked clearance corrections into the upper arm, thigh and running
knee rotations, with more room for the hands during the idle stretch.
Adjusted pelvis height using boot samples at quarter-frame intervals.
These corrections change the limb poses and preserve the clip names,
durations, key times and horizontal root motion. No runtime IK is needed.

| Measured item | Result |
| --- | --- |
| Output | 16,554,768 bytes |
| Skeleton | 56 original joints plus six tail joints, 39 with positive weights |
| Geometry | 19,541 vertices, 29,804 triangles, one skinned draw |
| Start island including shadow and post passes | 885,326 submitted triangles, 214 calls |
| Embedded images | Three original 2048 × 2048 PNGs |
| Clips | Running, Walking, Idle_03, Regular_Jump |

### Motion review

The viewer now opens the repaired file at the same scale. Keys 1–4 play
idle, walk, run and jump. Space cycles through them. During verification
I exercised all four keys and reviewed fresh island captures at multiple
points in the run, jump and idle. The dev-only `/char-63.html?review` mode
also loads the reference and saves two JPEGs with fresh server filenames
in `shots/`. Each compares eight equally spaced samples excluding the
duplicate endpoint, using the same locked camera and lighting for both rigs.

- [Face from the front](../../../shots/rusty-run-face.jpg) shows the eyes,
  smile and chin staying together through the arm swing.
- [Tail base from behind](../../../shots/rusty-run-tail.jpg) shows the
  narrow kink disappearing and the trailing boot clearing the tail.

I sampled Three.js skinning at 30 Hz and compared edge lengths to their
bind lengths, excluding edges shorter than .005 model units. Peak run
stretch in the face above the jaw fell from 2.96× to 1.00×. In the tail
behind the attachment it fell from 2.89× to 1.13×. In the adjoining
pelvis patch it fell from 2.11× to 1.48×. The idle glove peak fell from
2.99× to 1.50×. A separate 120 Hz intersection check found no crossings
between the sampled tail and boots, gloves or head, between the gloves
and head, or between boots. This is a sampled check of selected regions.
The shoulder and hip folds still stretch in extreme poses. The jump
looks down steeply and the idle stretch looks up. The hands can still
overlap the sleeves during the cross-body gesture. At 240 Hz one running
sample dipped .00013 model units below the floor. There is no terrain
adaptation or foot locking.

Checked the exported positions, normals, UVs, tangents, indices and
three image buffers byte for byte against the input. All matched.
Verified original joint names and inverse binds, normalized weights
and rotation keys, clip times, and an unchanged `ref/` tree. ESLint,
shell syntax and Git whitespace checks passed. No dependencies changed.

### Rig repair commands outside the sandbox

- `./tools/blender.sh rusty` three times. The first stopped before export
  because Blender imported more than one mesh object. The second built
  the initial repair and the third baked the clearance corrections.
- `./tools/dev.sh` once on port 5174, stopped with Ctrl-C after review.
- `open 'http://localhost:5174/char-63.html?review'` once. The dev server
  reloaded the viewer as the build and review code changed.
- `git add -f -- tools/blender.sh tools/character/rusty.py tools/character/rusty_weights.py src/character/viewer.js src/character/review.js shots/rusty-run-face.jpg shots/rusty-run-tail.jpg docs/sessions/codex/char-63.md`
- `git commit -m "Repair Rusty’s skin and tail rig and compare the running cycle in Three.js"`
- `git push origin codex/char-63`

No firewall or sandbox denials. The pre-existing untracked dev script
was left untouched.

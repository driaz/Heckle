# World 63 — Image B

## Reading the reference before building

The 1672 × 941 frame looks across a gap from just above the near island.
The tallest foreground silhouette is a pine on the left. The eye follows
a curling ochre path past a red spring pad, up three flights of uneven
stone steps to a bush and three airborne coins. Three suspended orange
boxes bridge the blue opening to the right. A slatted wooden ramp climbs
from a small landing to a long forked terrace with a higher flag plinth.
Two isolated coin islands and a larger fenced garden occupy the lower
right. The near land and the garden run out of the bottom of the frame.
Open sky between their outlines is important to judging the distances.

* Geometry gives the diorama its weight. Each island has a thick, broken
  lip of turf over staggered courses of rounded stones. The lower courses
  step in. Split corners, trailing leaves and roots soften the silhouette.
  The same scalloped evergreen tiers, round flowering shrubs, tufts,
  daisies, pegged rails, coins and stone steps recur at different scales.
  The spring, star, coin reliefs, rivets, ramp arrows and flag are separate
  forms with readable edges.
* Surface detail operates at several scales. Broad patches of lime and
  olive break into tiny flecks and ragged path edges. Warm sandstone has
  chipped seams, pits and layered colour. Wood grain follows each board.
  The collectible gold and cherry paint catch much tighter highlights
  than the earth, bark and foliage.
* Light comes from high camera-right, leaving warm upper planes, deep
  contact shadows under the rims and cool blue fill on the left faces.
  Haze lifts the rock shadows with depth. Soft clusters of cumulus sit
  below and behind the islands, with a few tiny, defocused echoes of the
  foreground islands. The hero objects and the course stay sharply legible.

## What shipped

The standalone `world-63.html` entry renders the static scene in
`src/world63/` on demand. Its module graph contains only local scene modules
and Three.js with its own geometry utilities. It has no player, simulation,
narrator or external asset requests. The reference stays in `ref/` and
is never used as a texture. There is no asset generation step.

The camera projects the layout onto terraces in world space. Seeded
masonry, plants, paths, wood and hardware form the course. The backdrop
uses a procedurally painted sky with distant island silhouettes. A depth
pass adds contact shadows and the composite softens the near rim.
Static objects are batched by material except where the local grain
direction matters.

## Viewing and captures

After starting the approved dev script, use `/world-63.html` for the
interactive view. Append `?capture` to save a uniquely named JPEG from
the fixed camera in `shots/`.
The two detail cameras use `?view=spring&capture` and
`?view=summit&capture`. The Vite middleware accepts same-origin JPEG
posts only in development. Each save logs renderer counts in the server
terminal. The two selected captures were renamed without re-encoding.

| Frame at 1672 × 941 | Submitted triangles | Draw calls |
| --- | ---: | ---: |
| `shots/b-30min.jpg` | 3,261,112 | 300 |
| `shots/b-final.jpg` | 3,261,240 | 300 |

The final scene has 1,630,618 triangles in 149 meshes. The totals include
the sun shadow pass, the colour pass and two full-screen passes. Session 1
waived the scene caps. The final pass brightened the question marks and
changed reflections on the spring. Two independent final renders produced
byte-identical JPEGs.

## Checks and differences

Inspected fresh full-frame and close-camera JPEGs saved by the page.
Checked geometry for finite attributes and valid indices, deterministic
rebuilds, camera projection and the import graph. The capture middleware
rejected incorrect method, type, origin, malformed body and oversized
input in local tests. ESLint passed for the new modules. The existing
Vite config needs `--global __dirname` for lint, as verified against the
original file. No production build was run.

The nearest stair blocks and evergreen tiers are more regular than the
reference. The scattered flowers and cloud contours differ. The distant
clouds and tiny island silhouettes are a fixed backdrop designed for this
camera, so there is no parallax in them in the inspection views.

## Outside-sandbox commands

Each command below has a separate owner approval request under AGENTS.md.

- `git checkout -b codex/world-63`
- `./tools/dev.sh` (stopped with Ctrl-C after the captures)
- `open 'http://localhost:5173/world-63.html?capture'`
- `git add -- .gitignore vite.config.js world-63.html server/worldCapture.js src/world63 docs/sessions/codex/world-63.md shots/b-30min.jpg shots/b-final.jpg`
- `git commit -m "Build the standalone World 63 floating islands and capture Image B"`
- `git push -u origin codex/world-63`

No sandbox or firewall denials. The pre-existing untracked dev wrapper
was left untouched. Only the two requested frames are tracked.

## Orbit controls follow-up

The viewer uses OrbitControls from the installed Three.js package. Drag
to orbit, right-drag to pan, scroll to zoom and double-click to restore
the opening camera. The wide view pivots around the crossing. The two
close views pivot on their subjects. The painted sky stays fixed and has
no parallax when orbiting.

The page draws once and coalesces changes into a single redraw per
animation frame. It reuses the static sun shadow, sky and postprocessing
buffers. Capture URLs skip controls entirely. Geometry remains at
1,630,618 triangles across 149 meshes. The verified fixed frame submitted
3,261,240 triangles in 300 calls. Subsequent orbit frames skip the shadow
pass and vary with frustum culling.

A fresh in-app capture on port 5174 matched the committed `b-final.jpg`
byte for byte with `cmp` and SHA-256. The extra JPEG stays untracked.
Simulated pointer and wheel events against Three.js in Node verified
initial framing, orbit, zoom, pan, reset and redraw coalescing in all
three views. The browser check covered the fixed capture. ESLint passed
for `src/world63/`. No dependencies or reference frames changed.

Outside-sandbox commands for this follow-up, each with separate approval
under AGENTS.md, are listed below. No firewall or sandbox denials occurred.

- `./tools/dev.sh` (5173 was occupied, so Vite chose 5174 and was stopped after verification)
- `open 'http://localhost:5174/world-63.html?capture'`
- `git add -- src/world63/main.js src/world63/model.js src/world63/orbit.js src/world63/render.js docs/sessions/codex/world-63.md`
- `git commit -m "Enable Three.js orbit controls while keeping World 63 captures fixed"`
- `git push origin codex/world-63`

## Image B, judge round one

I agreed with the five differences in [the judge's report](../../judge/round-1.md).
I gave the silhouettes more weight because the square notch on the centre
island was visible even at small sizes. I kept some roundness in the
shrubs and visible courses at the island tips, both present in Image B.

The masonry now shares a taper between courses. Its upper faces catch
warm light and the lower courses pick up blue from the sky. The lawns
have broader colour patches, and the winding dirt has shallow pits,
clusters of chipped stones and blades leaning over the edges. Separate
overlapping pine sprays, folded shrub leaves and fans of grass break up
the foliage. The stair flights have uneven joints, partial turf banks
and weathered risers. The pine tips and the middle flight on the left
still look more regular than in Image B. Some of the lower stone edges
are also sharper, especially beneath the ramp landing.

The original camera, controls, landmarks and backdrop are unchanged.
Before editing, a new in-app capture matched `b-final.jpg` byte for byte.
I inspected wide and close captures during the work, then compared two
fresh wide captures with `cmp`. They matched. I saved the second as
[`b-round1.jpg`](../../../shots/b-round1.jpg) at 1672 × 941. The other
working frames stay untracked.

Removing buried blocks, reducing subdivisions and batching the paving
brought the scene to 488,269 triangles in 125 meshes. The saved frame
submitted 976,542 triangles in 252 calls including shadows and the two
full-screen passes. ESLint and `git diff --check` passed. Node checks
covered repeatable geometry, finite attributes, valid indices, camera
framing and simulated orbit, zoom, pan and reset in all three views.

Outside-sandbox commands for this round each require separate approval
under AGENTS.md. There were no firewall or sandbox denials. The capture
page stopped reloading once, and reopening it restored captures.

- `./tools/dev.sh` (Vite chose 5174 because 5173 was occupied, stopped with Ctrl-C)
- `open 'http://localhost:5174/world-63.html?capture'` (twice, separately approved)
- `git add -- .gitignore src/world63/batch.js src/world63/flora.js src/world63/garden.js src/world63/surfaces.js src/world63/terrain.js src/world63/trails.js docs/judge/round-1.md docs/sessions/codex/world-63.md shots/b-round1.jpg`
- `git commit -m "Refine World 63 cliffs, trails, foliage and stairs for Image B round one"`
- `git push origin codex/world-63`

## Session 2 — reading Image C before building

I used the last intact Image C in this repository, blob
`ab6af5a5abf777cc777f5c695a603043bbd825b7` from the parent of
`19302c2`. The two renamed PNGs in the merge contain only a line break.
The original is a 1672 × 941 painting. I left the merged files alone.

The eye travels from the large cropped island at lower left up and to
the right. The first red spring, orange crossing, ramp, flag and fenced
outlier are the start cluster from Image B. Beyond it, a low route of
coin islands, rope bridges and a fenced landing comes into a broad second
spring plaza. Stairs split at the raised ramp, zigzag past a pine, and
finish on a sunlit causeway at the castle gate. Three small stones lead
down to a separate fenced reward garden. Open sky separates the routes.

The upper route begins at a pine and three coins. Small stepping stones
descend to a plank bridge and another pine. They climb again through a
five-coin arc and three orange blocks to the bridge near the causeway.
One island floats above that bridge. Farther back, small blue silhouettes
and separate cloud banks establish depth. The largest clouds frame the
upper left and lower right. The castle is the visual finish. Two round
crenellated towers bracket a dark arch, a pair of red star banners and
amber lights. Its pennant nearly touches the top edge.

I will use a shallow downward view and lay out the new platforms at
explicit elevations to keep the whole route legible across the wider
frame. Both springs, coins, blocks, ramps, firs, fence parts, deck planks,
rope posts, merlons and tower courses can share geometry or be instanced.
I will keep the earlier turf and masonry treatment, thin the small
plantings at this scale, and spend detail on silhouettes, connections,
the gate and the light on top of the stone. The orbit view should reveal
real decks, drooping ropes, stairs and towers. The very distant sky can
remain a soft painted backdrop. I will keep the previous B view available.

### Building the course

Merged `origin/main` at `11f822e` into `codex/world-63`. The default
`world-63.html` view now opens on Image C. The camera looks across two
chains of floating islands, four rope bridges, the second spring and
the castle approach. The map uses projected rim coordinates and landing
elevations. Each rim becomes a horizontal footprint in world space.
The rocks underneath taper toward the projecting corners of the big
decks. The ramps, sagging bridge decks, rope ties, gates, lights and
castle masonry are geometry that can be inspected from other angles.

The wide view reuses the starting cluster with a wider foreground lip,
a deeper underside and a broader shelf under the fir by the checkpoint.
The upper route uses instanced trees, shrubs and gold tokens. Fixed
woodwork retains local grain coordinates when batched. Dropping empty
groups after batching reduced the wide scene from 474 groups to 11 and
preserved the captured pixels.

The normal page uses Three.js OrbitControls. Drag to rotate, right-drag
to pan, scroll to zoom and double-click to reset. Add `?view=plaza` or
`?view=castle` for close inspection. The original perspective scene is
available with `?view=b`, `?view=spring` and `?view=summit`. Capture
mode bypasses the controls. The standalone page has no narrator.

### Frames and checks

Saved `shots/c-30min.jpg` at about 30 minutes. The final pass changed
the cloud banks and more distant silhouettes, lifted the light on firs
and turf, warmed the castle lamps, widened the trail at the spring and
added a shelf below the ramp. Both frames use the same fixed 1672 × 941
camera. Two fresh renders of the final view matched byte for byte.
The B view also matched `shots/b-round1.jpg` byte for byte.

The final wide scene has **984,864 scene triangles** counting every
instance. The browser recorded **224 draw calls** and 1,969,732 triangles
submitted for the first frame, including the shadow pass and two full
screen passes. The checkpoint had 979,015 scene triangles and 224 calls.

ESLint and whitespace checks passed. Two builds of the scene in memory
produced matching geometry and transform hashes. Checked vertex data,
indices and instance matrices, ray-tested the planting and bridge posts
against the turf and exercised rotate, zoom, pan and reset with synthetic
mouse events on all six views.

The cliffs are more regular and the stair runs more uniform than in
the painting. The small islands beyond the course and the clouds share
a fixed procedural sky texture, so they have no parallax during orbit.
The main route, castle and foreground props are modeled in 3D.

### Session 2 commands outside the sandbox

- `git fetch origin main`
- `git merge --no-edit origin/main`
- `./tools/dev.sh` (port 5173, stopped with Ctrl-C after verification)
- `open 'http://localhost:5173/world-63.html?capture'`
- `git add -- .gitignore docs/sessions/codex/world-63.md src/world63 shots/c-30min.jpg shots/c-final.jpg`
- `git commit -m "Extend World 63 to the Image C castle and floating island routes"`
- `git push origin codex/world-63`

No firewall or sandbox denials. No new dependencies or production build.

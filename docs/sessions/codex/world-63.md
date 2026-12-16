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

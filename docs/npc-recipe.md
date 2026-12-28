# A hopping NPC for World 63

This recipe fits a round Meshy character with stubby arms and feet. The
game reads the exported rig, one in-place clip and three scene properties.
It can play the GLBs without Blender or any files from the reference folder.

## 1. Identify and inspect the source

Run these from the repository root on the silo box.

```sh
./tools/blender.sh inspect-npcs
./tools/blender.sh angry_dumpling_sa
./tools/blender.sh puffball
./tools/blender.sh grumpy_cube
```

The last three commands build one model each in `assets/character/`. A clean
output folder works. The input mapping in `characters/hoppers.py` is
intentional. In the December 26 drop, `ref/meshy/puffball.glb` contains
Dumpling and `ref/meshy/angry_dumpling.glb` contains Puffball. Check a
Three.js front and side view against the concept art before assigning bones.

For a new model, add its input stem to `SOURCES` and allow its output stem
in `tools/blender.sh` in a separate wrapper commit. Check the asset layout.
The current reader expects one identity-transformed mesh, one indexed
triangle primitive, tightly packed float attributes and unsigned 32-bit
indices. Adapt the reader first if the export differs. Inspect dimensions,
direction, map sizes, loose pieces, edge counts and normals. The diagnostic
matches equal positions across UV seams without welding the rendered mesh.
Open boundaries inside overlapping inserts do not always need repair.

## 2. Fit the skin in Blender

Work in glTF coordinates with +Y up and +Z forward. `armature()` converts
points to Blender (x, −z, y) and uses parallel vertical bones. Place joints
in `skeleton()` and move the lowest sole to y = 0. Left is the character's
left (+X). Adjust `parts_of()` and `weights()` for each new silhouette.
Their thresholds are in source coordinates before grounding.

| Bone | Parent | Purpose |
| --- | --- | --- |
| Root | — | Ground origin and vertical flight |
| Body | Root | Lean, wind-up, lift the centre during stretch |
| Squash | Body | Deform the trunk, crown and belly |
| Face | Body | Rigid eyes, brows, mouth and their supporting skin |
| ArmL, ArmR | Body | Swing from each shoulder |
| FootL, FootR | Root | Plant independently and tuck during flight |

Weight detached pieces as units. Blend a fused shoulder over a band
spanning the join, keeping nearby belly vertices out of the arm group.
Keep facial inserts and the skin underneath on the same transform. Feather
the mask beyond the features. Put the face beside Squash in the hierarchy
so it can follow the changing surface without inheriting its scale. The
exporter writes the same weights used in Blender, inverse bind matrices and
sampled local pose channels into the source GLB structure. It preserves UV
splits, source triangles and compressed texture bytes by default.

The short-arm Dumpling has a model-specific repair in
`characters/dumpling_back.py`. After identifying parts and before weighting,
replace the stray rear folds with a rounded panel. Match the boundary by
position across UV splits, bridge the two open side seams and sample intact
dough from the existing texture. The contour, radii and UV sample are
specific to this mesh. Check a new source against the back and rear
three-quarter art before reusing them. The current build verifies every
panel edge has an opposite edge and keeps the original triangle count.
World 63 uses short arms at all three placements. The original long-arm
asset remains archived. Use `/world-63.html?review=dumpling` for the
starting island and the three attack bounds.

## 3. Groom a plush body before rigging

Skip this section for bare skin. Tiny's useful ideas were the bind-space
face mask, area-weighted sampling and grazing light. Short ridges alone
could not hide Puffball's hard silhouette. In `characters/puff_coat.py`,
`round_shell()` moves the spikes onto an ellipsoid and blends its normals
into the protected face. For a different shape, refit the radii and masks.
Check the brow line, chin and corners of the cheeks from an angle.

`grow()` samples 24,700 trunk and 6,200 limb roots with a fixed seed.
Reject roots or tips that cover the features or cross the ground. Sweep
locks away from the eyes and down the back. Limb locks are 34% of trunk
length. A 256² RGBA strand texture made in Blender gives each two-triangle
lock a broken outline. All four vertices inherit the interpolated weights
of the source triangle. Use the shared skin and a second masked material,
`Lilac locks`, cutoff .23. Keep the surface normal on both sides and use 4×
anisotropy. Alpha-to-coverage left bright speckles in this game's composite.
Wide cards read as scales, and reversing the comb at the equator left a
visible ridge. Inspect the back as well as the face.

For Puffball, vary the sweep in waves across adjacent roots and randomly
mirror the curved strand mask. Keep the tufts opaque after the alpha test.
Blending revealed triangles from the underlying shell. In `hoppers.js`,
scale the premultiplied colour and alpha together toward the tips. In
`render.js`, the half-float buffer retains that extra weight above one.
Only tagged pixels get a four-sample filter and gentler ambient occlusion.
Keep the tag and the composite together if changing render targets.
Check the same view with the coat hidden to catch unintended scene changes.

## 4. Key the hop and choose a route

In `animate()`, edit key poses at 60 Hz and sample every frame. Scale the
trunk vertically by s and horizontally by 1/√s in both axes. Lift Root
with a parabola between launch and land. Match first and last poses and
keep X/Z travel out of the clip. Grounded feet have no pitch or lift.

| Character | Crouch | Launch | Land | Deepest landing | End | Root peak in model units |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Short-arm Dumpling | 10 | 14 | 30 | 33 | 48 | .463 |
| Puffball | 7 | 11 | 45 | 50 | 64 | .660 |

Export the clip as `Hop` with scene extras `launch` and `land` in seconds
and `height` measured on the grounded base mesh. In
`src/world63/hoppers.js`, include the asset in the Vite glob and add a
path. Use `height` there to tune world size. Pick a convex island with
`grassHeight`, two X/Z endpoints, an integer hop count and a pause in
seconds. Check the entire segment against stairs, props, pickups, bridge
landings and other patrols. Endpoints alone can miss a stair corner.

`hopPatrol()` derives the fraction of a leg from completed hops and the
airborne fraction of the current hop. A fourth hop turns 180° in place
at 42% of the lift. Sample the turf under both ankles, position the body at
the mean, and undo each foot correction before the next mixer update.
Use an enclosing sphere large enough for the apex. In play, advance the
patrol group with the player position and audio on the 120 Hz controller
tick, then resolve player contact before updating the camera.

### Attacks and physical contact

For a rolling character, bake a full forward turn on Root. For each angle
rotate around the body center and shift the lowest vertex onto the floor.
Puffball exports this clip as `Roll`. Keep travel in
`src/world63/hopper-attack.js` so aiming, terrain, recoil and the return
hops use a single safe segment. Give the path a list of connected grass
banks. Share the model data between placements and clone the skeleton.

Dumpling uses a separate Blender `Bounds` clip. The `bounds` metadata
gives three takeoff and landing pairs in seconds. Each span moves 23%,
32% or 45% of the safe line, respectively. Keep Root lift within .48,
.70 and .93 body heights. Key the recovery after the final squash.
When Rusty makes contact, finish the current landing and cancel the
remaining jumps. Play a squish once per touchdown.

Puffball uses the ground roll with an additional Blender `Spin` clip.
In the air rotate about the center and add a parabolic lift. Remove the
pivot offset when sampling the collider. During the spin, draw back along
the locked line only as far as the starting lawn and obstacles allow.
Keep the original patrol point for the return, including hits behind it.
Use the integral of the speed ramp for both ground travel and roll phase.
Start a single whirling loop on entry to
the spin. Follow the root's angular speed through touchdown and release
the sound at the first collision or the end of an uninterrupted roll. Use `?review=puff` on `/world-63.html` to compare
a direct hit and a sidestep. Enable the sound in the preview to hear it.

For Tiny use `./tools/blender.sh tiny` to rebuild both skins. The planted
walk pose supplies the joint bases for `Dive`. Ground the posed skin before
adding the arc. At 60 Hz the launch, landing, end of skid and recovery are
frames 12, 30, 58 and 83. Keep the timing in `troublemakers.dive` in sync.
The skid sound uses the same landing and braking interval.

Use separate simple shapes in `src/world63/npc-contacts.js`. The cube has a
rotated square footprint. Lift the collider with the animation so the player
can run underneath. Apply the shove once per impact, with usable steering
and a floor check before each displacement. The development reviews
`?review=dumpling` and `?review=contacts` on
`/world-63.html` capture misses and hits respectively.

## 5. Verify in the game

```sh
node --test tests/hoppers.test.js tests/troublemakers.test.js
node tools/check-controller.js
node tools/check-obstacles.js
node tools/check-shortcuts.js
./tools/dev.sh
```

Use the printed local port and the full path, for example
`open 'http://localhost:5173/world-63.html?review=hops'` with owner approval.
The development review saves fresh JPEGs to `shots/` and returns to
`/world-63.html`. It records three warm, unculled scene counts, matched
Puffball views, then front, side, 30 fps and 60 fps sheets for each actor.
Read the new paths from Vite. Adjust the cameras and frame selection for
each new route. The frame rates are fixed simulation samples, not a GPU
benchmark. Look for sole drift through the pause, face stretch, detached
arms, exposed bald spots and occlusion on the return. Keep the captures
local. Check the repo's asset tracking rules before staging new models.

## Grumpy Cube — move from the planted foot

The case-sensitive source is `ref/meshy/Grumpy_Cube.glb`. Both mitts and
the negative-X foot are separate pieces. The positive-X foot shares a
join with the body. See `ankle_weights()` in `characters/grumpy_cube.py`
for its bind-space mask. Keep the sole fully on FootL and fade into
Squash above the ankle. Paint the face rigidly before deforming the body.

The clip `WaddleSlam` has six 18-frame steps. Rotate Body about the
supporting sole while the opposite foot lifts. Move the planted foot
back in local Z by the same distance the actor advances. Start and end
with half steps, bringing both feet together for the jump. The exported
step count, beat and stride let `cubePatrol()` derive travel directly
from that ankle track along the line in `cubePath`. Undo the previous
terrain and stride corrections before sampling the next pose.

Launch at frame 124, reach the apex at 149, hold through 158, touch down
at 172 and compress most at 175. Finish at 201. The runtime turns during
ascent and the hold. Keep the descent vertical. The bounding sphere has
to include the full jump even when the ground is outside the camera.

Use `/world-63.html?review=cube` on the local dev server for the capture
sheets and looping preview. The play link returns to the ordinary level.

For the revised cube, `frown()` replaces the original grey groove with a
blue patch and a raised, tapering dark arc. Both use Face weights. It
expects this source's specific 20-point rim. Keep the vertex colour
attribute on export and verify the shading at rest and on impact.
`PEAK` is the model-space lift, currently 2.8125. Adjust the bounding
sphere and both fixed review cameras if the height changes again.
`cubePatrol.update()` triggers a single `cubeSlam()` at the land marker.
Seeking a pose stays silent. The review offers an opt-in impact preview.

## 6. Give a patrol stomp and tail reactions, a live attack and an exit

Use the path name as the key in `combat.stomps` in `src/world63/tuning.js`.
The walkers use `tiny`. Each stomp or tail strike costs one hit point.
For a two-hit enemy, choose a visible change that lasts from the first
hit until reset. Keep the patrol object and its original scale alive.
Set the same key in `tail.mass` to tune recoil and impact pitch. The
default is 1. A heavier character travels less and sounds lower.

1. Extend `sampleBody` in `src/world63/npc-contacts.js` with the base,
   height, footprint and top radius. Use the authored lift and remove any
   roll pivot. The same sample drives the swept test and the debug view.
   Set `dangerous` only across the dangerous clip keys. If several parts
   belong to one strike, keep the contact latch through the last part.
   Specify the lawn or connected banks so a different floor is safe.
2. Give the patrol a `cancel()` that stops looped effects and skips the
   remaining attack, and a `reset()` that restores the authored starting
   pose, clock, mixer weights and effects. The shared patrol update skips
   defeated and stunned actors. Keep the return path clear from any point
   where a stomp or tail strike can interrupt the clip.
3. Check `/world-63.html?hitboxes=1` in the development game. Cyan is
   Rusty, mint is a valid top, red is live damage and slate is inactive.
   The gold capsule shows the tail during the sweep. Check both sides
   and confirm that a wall blocks strikes and recoil.
   Compare wind-up, contact, recovery and the highest and lowest poses.
   Test both jump heights, one-hit accounting and reset at 15/30/60/120 fps.
4. Add a palette under the same key in `src/world63/impact.js`. In
   `particlePool.burst`, choose a silhouette, spread and gravity for the
   character. A falling square chip reads differently from a rising tuft.
   The shared pool emits once when the compressed skin disappears. Leave
   the skin in the scene so a restart only restores its visibility.
   If the actor uses custom shading, keep its material hook when adding
   the flash. Check a second placement in the same frame, including fur.
5. Add the new actor to `gameplay-review.js` and exercise the real keys.
   Open `/world-63.html?review=gameplay&hitboxes=1` on the local server
   with approval. The four review sheets and the final measurement use
   fresh names in `shots/`. The last frame includes two aligned cube
   impacts, the hit effect and counts before and after ten resets.

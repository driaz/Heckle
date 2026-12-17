# Session 4 — Rusty in World 63

## Controller review before implementation

The existing game mounts Ecctrl and a floating Rapier capsule in React Three Fiber.
Physics steps at 60 Hz. Movement impulses close part of the velocity error each
frame, with separate damping when input stops. The base speed is 5 units/s,
rising to 8 with sprint. Air steering uses a 0.2 multiplier. Jump sets upward
velocity from a base of 4 when the downward probe allows it. Holding the button
can trigger another jump on landing. Releasing it does not cut the ascent.
The local gamepad adapter filters each axis, maps L1 to sprint and rotates the
camera by a fixed amount per frame. Fall recovery picks a checkpoint by Z.

The slow approach to target speed, weak air correction, distant camera and lack
of a timed jump buffer or ledge grace could all make input feel dull. Z alone
cannot identify a landing on this folded course. I will leave the original game
intact and give the standalone Three.js page a fixed-step kinematic controller
with explicit acceleration, braking, jump timing and surface identity. This also
lets a Node check exercise precisely the motion used by the page.

## Playing

Created `codex/controller-63` from freshly fetched `origin/main` at `a6f93a8`.
Rebuilt the supplied Rusty rig through Blender and committed its self-contained
16,554,768-byte GLB separately. No packages changed.

Open [World 63](http://localhost:5173/world-63.html) with the local server
running. Use WASD or the arrows to run and hold Shift to walk. On a standard
gamepad, tilt the left stick for speed. Tap or hold Space or the bottom face
button (A / Cross) for a short or high jump. Drag to orbit or use the right
stick. Hold M or the top button (Y / Triangle) to pause on the route map.
The red dot locates Rusty. Release to continue. The earlier orbit view is
available with `?view=c`. The other named views and fixed captures still have
their own inspection path.

Movement, jump and follow settings are in [tuning.js](../../../src/world63/tuning.js).
The simulation runs at 120 Hz with 100 ms of ledge grace and a 120 ms jump
buffer. It damps the walk, run, idle and jump weights and samples the jump pose
by vertical velocity. Longer falls hold the extended pose. The camera retracts
around solid obstacles. A contact shadow tracks the floor while the sun's
shadow map stays cached.

The world builders emit 265 simple shapes from the same layout parameters as
the artwork, before batching. These include the island rims, stair treads and
shoulders, pavers, sloped ramps, sagging decks, spring pads, orange blocks,
flag base, trunks, fences and fort. Collision never queries rendered triangles.
A landing stores an inset point on the last island. The death, respawn and
reached-the-fort events go through one local logger. Arrival fires once when
Rusty enters the fort grounds. Coins and springs remain scenery with no
collection or launch mechanics.

## Measurements and route

Run `node tools/check-controller.js` from the repository root. Times include
the first 1/120 s tick to reach the target. Range ends on the first grounded
tick on a level track, with the stick held fully forward. Height is measured
at the controller's feet, excluding the animated pose.

| Measurement | Result |
| --- | ---: |
| Run speed | 6.60 units/s |
| Rest to run | 125 ms |
| Run to rest | 83 ms |
| Held jump height / range / duration | 1.707 units / 4.730 units / 717 ms |
| Immediate release height / range | 0.392 units / 2.255 units |

**No layout changes were needed.** The [route map](../../../shots/controller-route.jpg)
marks five jumps and three walkable seams. Width is the uncovered interval on
the mapped line, clipping against the surface edges before foot-radius or
ledge forgiveness. Margin subtracts that width from the 4.730-unit level jump.
The separate route simulation handles actual elevation changes and braking.
It starts each leg from rest, sends normalized direction and jump inputs,
and reaches the gate without a death, position writes or velocity overrides.

| Crossing in travel order | Width | Margin |
| --- | ---: | ---: |
| 1 · First stairs to landing | 0.514 | 4.216 |
| Upper stair seam | 0.002 | 4.728 |
| 2 · Summit to orange blocks | 1.590 | 3.140 |
| First block seam | 0.031 | 4.699 |
| Second block seam | 0.031 | 4.699 |
| 3 · Blocks to flag terrace | 0.408 | 4.322 |
| 4 · Flag side to bridge island | 0.847 | 3.883 |
| 5 · Fenced landing to plaza stairs | 0.488 | 4.242 |

The [jump sheet](../../../shots/controller-jump.jpg) shows one continuous
full-speed takeoff, held jump and air brake onto the first orange block.
Open `/world-63.html?review` in development to generate a start frame and both
sheets in `shots/` with fresh filenames. I checked nine additional camera
positions along the route. The final three captures matched the selected
frames byte for byte. No OS screenshots were used.

## Rendering and checks

The playable scene contains **1,014,670 triangles** including instances,
Rusty's 29,804 triangles and the two-triangle contact shadow. The whole
map fits in **226 draw calls** including both full-screen passes and the
static shadow pass. No frame exceeded the session limits.

| Browser capture | Submitted triangles | Calls |
| --- | ---: | ---: |
| Start, first frame | 1,938,794 | 192 |
| Jump sheet, landing with cached shadows | 1,014,674 | 115 |
| Top-down map, all objects and shadows | 1,999,538 | 226 |

The controller check covered short and held jumps, grace expiry, early presses,
no repeat on hold, the full route, fort arrival, death and last-island recovery.
Separate checks exercised all four bridges and both ramps, keyboard, mouse,
gamepad dead zones and buttons, focus loss and the map with synthetic inputs.
ESLint passed for World 63 and the check script. The world entry resolves to
27 local modules and Three.js only. The original game entry, its components,
configuration, dependencies and server files match the base. I did not load
the original page because its default path starts a paid narrator session.

I would tune air braking first after a hands-on playtest. The long drop past
the flag makes it easy to overshoot the bridge island. Tilt the view down to
spot it. The camera can still brush foliage, and the animated boots do not
individually follow bumpy turf or stairs. I did not test a physical gamepad.
The route check covers one complete route, not every possible shortcut.

## Outside-sandbox commands

Each invocation below requires its own approval under AGENTS.md.

- `git fetch origin`
- `git checkout -b codex/controller-63 origin/main`
- `./tools/blender.sh rusty`
- `git add -f -- assets/character/rusty.glb`
- `git commit -m "Ship the repaired animated Rusty character for World 63" -- assets/character/rusty.glb`
- `./tools/dev.sh` on port 5173, left running for playtesting
- `open 'http://localhost:5173/world-63.html?review'`
- `open 'http://localhost:5173/world-63.html'`
- `git add -f -- world-63.html src/world63 tools/check-controller.js shots/controller-jump.jpg shots/controller-route.jpg docs/sessions/codex/controller-63.md`
- `git commit -m "Make World 63 playable from the start island to the fort"`
- `git push -u origin codex/controller-63`

No firewall or sandbox denials. No production build. The pre-existing untracked
dev wrapper is unchanged.

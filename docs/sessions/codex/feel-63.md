# Session 5 — World 63 controller feel

## Final result · December 24, 2026

The owner approved the feel after the second gamepad round. No slider changes
were supplied, so the final [settings](../../../src/world63/tuning.js) are
the ones tested in `b4299e3`. The first checkpoint, `2fa40c8`, added the
gamepad readout and recorded the baseline. The second added solid obstacles,
silent pickups, the double jump, live controls and both review sheets.

The final checks passed with those settings. Rusty reached the fort using
only single jumps, crossed all four bridges both ways and collected each of
the 31 coins in individual contact tests. The shortcut check reproduced
all 16 mapped examples. They remain open for the owner's decision.

## First playtest

Started `codex/feel-63` from main at `76d3ecc`. Opened the standalone
[World 63 page](http://localhost:5173/world-63.html) with the approved dev
server. No narrator or original game code changed. The gamepad panel in
development shows the browser's device name, mapping, raw axes and pressed
button indices. It marks the active standard pad and ignores unsupported
mappings. Keyboard play remains available if the browser denies gamepad access.

Move with WASD or arrows, hold Shift to walk, drag to orbit, jump with Space
and hold M for the map. The standard gamepad equivalents are left stick,
right stick, A / Cross and Y / Triangle. Press a button with the page focused
to let the browser expose the pad.

### Before tuning

`node tools/check-controller.js` reached the fort with single jumps, then
verified death and respawn. Measurements use the 120 Hz controller on flat
ground at 6.6 units/s. A held jump lasts 717 ms.

| Measurement | Baseline |
| --- | ---: |
| Held jump height | 1.707 units |
| Held jump distance | 4.730 units |
| Rest to run | 125 ms |
| Run to rest on ground | 83 ms |

My first guess is that air braking makes the flag drop tricky. Releasing
full input in the air takes 208 ms and another 0.653 units to stop. I tested
a 15-tick run-up to (-5.15, 12.38), aiming at (-1.75, 12.06) with a held
jump. Releasing the stick 34–66 ticks after takeoff (283–550 ms) landed and
stayed on island 45 across all 33 timings. Holding forward overshot. That
test assumes perfect aim. The 0.16 radial dead zone also leaves only 40%
speed at half stick, which may make small adjustments feel slow.

Synthetic checks passed for connecting after load, raw readout, ignoring an
unmapped pad, rest noise, jump edges, map, both sticks, focus, disconnect and
keyboard fallback. The owner then tested a physical controller and reported
trunks and coins first. I followed that order and left air braking at 32.

The world check counted 984,864 static triangles and 265 collision shapes.
The DOM panel adds no geometry or draw calls. Prior measurements were
1,014,670 scene triangles including Rusty and his shadow, 115 cached-frame
calls and 226 calls on the full map. See the new measurements below.

### Permissions

The browser launch required approval for
`open 'http://localhost:5173/world-63.html'`. The branch checkout, dev
wrapper, staging, commit and push use the pre-approved commands. No rule
refusals, firewall or sandbox denials, package changes or generated images.
The pre-existing untracked `tools/dev.sh` is unchanged.

## Second playtest

The original polygonal trunk tests never penetrated the core in my simulations,
but many direct runs slid around it and continued behind it. The new radial
response stops head-on approaches. The player's body clears the bark, while the
smaller foot overhang still applies to landings. Bushes and foliage remain free
to walk through. No platforms or scenery moved.

| Area | Changes |
| --- | --- |
| All 10 trees | Round trunks at 0.405 × tree scale, previously 0.34, plus body clearance |
| Fences | Extended 19 rails to the actual ends, made low rails and 46 posts resist auto-step, used round post contact |
| Four bridges | Added 16 anchor posts and 8 sagging rope barriers. Walking down the middle works in either direction |
| Stairs, banks, stones and both ramps | Gave flat surfaces solid sides or backing. Kept the overlapping stair turn walkable |
| Flag and fort | Round contact on the existing flagpole and towers. Added the roof flagpole and base, 2 gate jambs, 5 wall and 16 tower battlements. Aligned the two forecourt posts to the stonework |

The 314 simple collision shapes are independent of the render meshes.
The original gate wall, keep, spring pads, orange blocks, flag pedestal,
island rims and bridge floors already supported contact. The springs still
have no launch behavior. Thin details such as lanterns, fabric and individual
twigs have no separate hitboxes. This remains a platform controller with
top and side tests, without general overhead collision.

The 6 large and 25 small coins now use the existing instancing system.
Touch removes all parts of that coin and refreshes the shadow map. The silent
counter persists through deaths and resets on page reload. No audio added.

Press Space or A / Cross again in the air to jump and flip. A fresh press
within ledge grace still spends the first jump. After grace, a walk-off leaves
one lift. A short simulation on a descending press prioritizes a buffered
ground jump if the current path will land within the buffer. The second lift
uses a fixed height even for a tap. Only the model rotates, with the duration
limited to finish by the second apex. Landing or respawn restores the jump.

Open **Tune Rusty** below the coin count in development. Changes apply while
playing. Use **Show / hide changes to copy**, then copy the selected text
before a reload. The panel uses the lil-gui module already shipped with Three.js.

| Setting | Old | Final |
| --- | ---: | ---: |
| bodyRadius | Foot radius 0.105 used at trunks | 0.23 |
| bodyHeight | 1.00 hardcoded | 1.14 |
| doubleJumpHeight | — | 1.42 |
| flipTime | — | 0.30 s |

No existing speed, braking, steering, camera, first jump or forgiveness values
changed. The final run matched all four baseline measurements.
Pressing again at the first apex gives 1.420 units of lift,
3.127 total height, 7.700 units of level range and 1.167 s airborne.
The [contact sheet](../../../shots/feel-doublejump.jpg) follows one
actual run with air braking onto the first orange block.

### Route check at final values

The [route map](../../../shots/feel-route.jpg) subtracts the uncovered width
from each level range. Real height differences and braking are tested separately.
The complete single-jump route passed through the fort, death and respawn.

| Crossing | Width | Single margin | Double margin |
| --- | ---: | ---: | ---: |
| First landing | 0.514 | 4.216 | 7.186 |
| Upper stair seam | 0.002 | 4.728 | 7.698 |
| Orange blocks | 1.590 | 3.140 | 6.110 |
| First block seam | 0.031 | 4.699 | 7.669 |
| Second block seam | 0.031 | 4.699 | 7.669 |
| Flag terrace | 0.408 | 4.322 | 7.292 |
| Bridge island | 0.847 | 3.883 | 6.853 |
| Plaza stairs | 0.488 | 4.242 | 7.212 |

The flag drop still passes all 33 release timings from 283 through 550 ms
on the tested line. A late landing can touch the new end post or rope. The
checkpoint now allows the same foot overhang on these as on the lawn. Staying
on full stick still overshoots. The timing window measures the simulated
approach. The owner approved the overall feel without reporting a separate
success rate for this landing.

### Shortcut review

The map groups similar jumps by section. Each arrow is a tested example where
a held single jump missed from the same sampled takeoff. The check compares a
standing start and a half-unit run-up, several second-press timings and a
quarter second of stable footing. It also prints alternative pairs along the
route and among the side islands. Different rim positions, delayed ledge
jumps and arbitrary steering can change reachability. The sampled runs
cannot rule out other single-jump approaches. No shortcut was blocked.

| Map | From → to | What it skips or opens | Recommendation |
| --- | --- | --- | --- |
| A | Start lawn → upper stairs | First landing and stair bend | Keep as a skill jump |
| B | First landing → flag terrace | Summit and entire block crossing | Block if the summit is required |
| C | Summit → flag terrace | Orange block row | Keep for a well-timed jump |
| D | Flag approach → far bridge bank | Drop and bridge | Keep as a late aerial recovery |
| E | Flag → plaza stairs | Drop, bridge and fenced bank | Block to preserve the bridge section |
| F | Bridge island → top of plaza stairs | Bridge and stair approach | Block to preserve the crossing |
| G | Far bank → plaza | Last gap and stair climb | Keep |
| H | Plaza → upper walk | Switchback | Keep as a vertical shortcut |
| I | Switchback → fort grounds | Upper walk and final climb | Block if the final approach matters |
| J | Upper walk → gate | Final stair bend | Keep |
| K | Forecourt → keep | Wall and roof access, then tower tops | Keep for exploration |
| L | Flag → lower coin trail | Lower bridge island detour | Keep for collecting |
| M | Plaza → outer coin garden | Small offshoot stones | Keep as a reward for timing |
| N | Upper walk → gold arc | North bridge and intermediate stones | Keep |
| O | Court → high coin island | Backtracking along the high walk | Keep |
| P | Start lawn → low terrace | Early access to the lower branch | Keep |

### Final checks and permissions

- `node tools/check-controller.js` checked jump timing, held input, buffered
  jumps, reversal, landing and respawn resets, the route and all 31 pickups
  using test contacts. It did not play a continuous all-coins route.
- `node tools/check-obstacles.js` tested 360 direct approach angles per trunk,
  the remaining barriers on isolated flat ground and all four real bridges
  in both directions.
- `node tools/check-shortcuts.js` checked the mapped jumps and flag timings.
  ESLint and Git whitespace checks passed.
- The game wrote the starting frame and both sheets via
  `open 'http://localhost:5173/world-63.html?review'`, which required approval.
  I inspected the three fresh JPEGs and checked the selected copies byte for
  byte. The scene remains at 1,014,670 triangles with all coins present.
  Start submitted 1,938,794 triangles in 192 calls, landing 1,014,674 in 115
  and the whole map 1,999,538 in 226. All are within the session limits.
- Git staging, commit and push were pre-approved. No commands were refused,
  no firewall or sandbox denials, no dependency changes and no generated art.
  No builds or narrator sessions. The original game entry and its dependencies
  were left untouched and its paid default page was not opened.

### What to tune next

Keep the approved movement and camera settings. If players repeatedly
overshoot the flag drop, test air braking first and compare the release
window with the 33 successful timings above. The next design decision is
whether to preserve the summit and bridge crossings by limiting B, E, F
or I in a later layout session.

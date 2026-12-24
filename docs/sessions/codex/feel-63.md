# Session 5 — World 63 controller feel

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
keyboard fallback. Physical pad feedback is pending. No tuning changed yet.
The double jump, final route and shortcut checks, and captures follow feedback.

The world check counted 984,864 static triangles and 265 collision shapes.
The DOM panel adds no geometry or draw calls. Prior measurements were
1,014,670 scene triangles including Rusty and his shadow, 115 cached-frame
calls and 226 calls on the full map. No fresh render counts yet.

### Permissions

The browser launch required approval for
`open 'http://localhost:5173/world-63.html'`. The branch checkout, dev
wrapper, staging, commit and push use the pre-approved commands. No rule
refusals, firewall or sandbox denials, package changes or generated images.
The pre-existing untracked `tools/dev.sh` is unchanged.

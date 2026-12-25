# Session 6 — Tiny Troublemakers and music

December 24, 2026 · `codex/npc-63` from `75220ff`

See the [December 25 follow-ups](codex/npc-63.md) for the tracked peach
coat, how to rebuild it, and the later movement and audio changes.

[Patrol with Rusty](../../shots/npc-patrol.jpg) · [Walk and turn](../../shots/npc-walk-strip.jpg)

Three Tiny Troublemakers patrol the main route on the standalone World 63
page. Two are visible from spawn. They pass through Rusty and stop when the
map pauses play. Each uses its own skeleton and mixer, with one shared
geometry and material. The terrain, props, coins, Rusty and narrator are unchanged.

## Follow-up soundtrack trial

Daniel approved the 1.5× size and asked to try the other supplied track.
[World 63](http://localhost:5173/world-63.html) now plays Cloud-Hopping
by default. [Compare Sly-Sneaky-March](http://localhost:5173/world-63.html?music=march)
with the same controls, .35 gain and 80 ms overlap. Both WAVs stay in
`ref/audio/` and only the selected track loads. Cloud-Hopping runs 104.52 s.
Its stereo RMS measured −17.9 dBFS against −18.0 dBFS for the march.

Vite reported the page reload. A local playback test with simulated Web
Audio and the actual PCM samples verified both selections, gain and loop
boundaries. Listening preference is still open. The scene remains at
1,066,816 triangles and 118 cached calls before culling. No new approval
requests, refusals, sandbox or firewall denials, or generated images.

## Daniel's first playtest

A gamepad button alone did not unlock music on the box. A key or click did.
Daniel asked for playback on load if possible and suggested trying 1.5× or
2× the original NPC size. I used 1.5×, taking the scale from .18 to .27.
The walk is now about .54 units tall beside Rusty's 1.14. The paths grew by
about .05 units to fit seven strides at the larger size. The feet stop on
the same double-contact pose at both ends. I left 2× for a possible later
comparison. Daniel requested no other changes.

The game now requests playback as the page loads. If the browser keeps
Web Audio suspended, a small “press any key or click to start” prompt
remains until the context runs. A temporary in-game check confirmed the
WAV decoded and the audio clock was running, but the page already reported
user activation. Gesture-free playback therefore remains browser-dependent.
The final review mode stays silent until it returns to play.

The original 59.72 s stereo PCM file at `ref/audio/Sly-Sneaky-March.wav`
loads directly through Vite. The decoded buffer overlaps the quiet lead-in
and tail by 80 ms, then loops from the end of that overlap. Both channels
meet at consecutive source samples. The file is unchanged. I checked the
sample boundary and simulated blocked startup, click recovery, single-source
playback, mute and map input. I did not independently audition the seam.
Gain starts at .35 and hidden tabs fade to silence. M toggles music, so
the keyboard map moved to hold Tab. Y still holds the map on a gamepad.

## Source and build

The supplied turnaround shows Tiny alone. The source file
`ref/meshy/tiny_troublemaker.glb` faces +Z and stands 1.90 units tall
at rest. It contains 10,280 vertices, 17,382 triangles, 23 bones, one
material and 2048² base color, normal and metallic/roughness textures.

| Source clip | Duration | Treatment |
| --- | ---: | --- |
| Walking | 1.033 s | Already in place. Closed the endpoints exactly and grounded the soles at the original key times. Used for patrol. |
| walking_2 | 1.167 s | Removed 1.185 units of forward travel and residual pose drift. Grounded and retained as an unused alternate. |
| Running | 0.633 s | In place. Preserved byte for byte and unused. |

One headless build with `./tools/blender.sh tiny` ran
[the build script](../../characters/tiny.py). The tracked
[game GLB](../../assets/character/tiny_troublemaker.glb) has 17,382 triangles
and three 1024² textures. Geometry, UVs, joints, weights and inverse binds
match the source bytes. I saw no face or extremity fault at the play
camera distance that warranted a rig repair. The very short feet roll
onto their edges and can overlap in profile in the close strip. No repaint,
remeshing, new clips or second build.

## Final patrols

Endpoints are world X/Z. Offset is a fraction of the outward leg. Speeds
are world units per second. The list, scale, base speed, .40 s turn and
music gain live in [tuning.js](../../src/world63/tuning.js).

| Island | A | B | Offset | Speed | One leg | Min. rim clearance |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Start lawn 0 | −18.65, 26.22 | −17.64, 26.37 | .22 | .1900 | 5.37 s | 1.886 |
| First landing 1 | −15.12, 17.59 | −14.30, 18.20 | .67 | .1824 | 5.60 s | .564 |
| Plaza 51 | 7.78, 4.36 | 7.97, 3.355 | .44 | .1976 | 5.18 s | 1.726 |

The loaded turf is sampled every .05 units or less along each line. Each
model advances about .54 model units per walk cycle, based on planted foot
travel. A 120 Hz simulation checked both directions and turns, shared
resources, heading and ground contact. The closest rim clears Rusty's .46
width. The minimum horizontal gaps to trunk and coin boundaries were 3.91
and 2.35 units respectively. Sampled sole penetration between keys was
below .001 world units. No new collision shapes were added.

## Rendering and checks

Daniel retained the Session 5 allowance of 2 million scene triangles.
The existing scene already exceeded the default 1 million. The draw-call
limit remains 300. The full counts below assume all coins present, cached
shadows, both post passes and no frustum culling. Scene geometry excludes
the two post quads. The spawn rows are actual renderer submissions with
those quads included and shadows warmed up.

| Measurement | Before | After |
| --- | ---: | ---: |
| Scene triangles | 1,014,670 | 1,066,816 |
| Full frame calls before culling | 115 | 118 |
| Spawn triangles submitted | 953,930 | 988,694 |
| Spawn calls submitted | 81 | 83 |

The final fixed spawn view averaged 60.0 fps over 120 frames at 1672 × 941
after 30 warmup frames. The 95th percentile was 17.0 ms. This samples the
opening view only. The final wide shot submitted 1,066,052 triangles in
117 calls. The game wrote fresh JPEGs and I checked both selected copies
byte for byte. Controller, obstacle and shortcut scripts passed, along
with ESLint on the affected modules and Git whitespace checks.

## Permissions and next steps

- Daniel approved adding the launcher option in its own commit
  `29c0990`. No other file under `tools/` changed. The pre-existing
  untracked dev launcher was left alone.
- The command requiring approval was
  `open 'http://localhost:5173/world-63.html?review=npc'` three times,
  for initial play, the resize and audio check, and final evidence.
  The dev server, Blender wrapper and branch Git operations were pre-approved.
- No refused commands, firewall blocks, sandbox denials, package changes,
  generated images, video files or production builds. The two JPEGs are
  game captures. Only the supplied WAV is used.
- Next, compare the two tracks during the route and listen through the
  first full Cloud-Hopping loop on the box. Keep the approved 1.5× size.

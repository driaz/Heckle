# World 63 — patrols, movement and sound

## Pull request summary — Give World 63 four distinct NPC attacks

World 63 now has four recurring characters. Each attack has a visible
windup, a way to dodge and a distinct physical response. Hits push Rusty
without changing health or score.

| Character | Where to look | What to try |
| --- | --- | --- |
| Tiny Troublemaker | Starting path, next island and plaza | Sidestep the dive and watch the dust trail as Tiny slides past. |
| Angry Dumpling | Beside the first spring, beyond it near the tree and on the flag terrace | Watch the short-arm Dumpling make three increasingly long, fast bounds. Move sideways after the crouch. |
| Grumpy Cube | Both sides of the plaza spring | Watch the alternating waddles and slams. Stand just inside the dust ring, then try jumping clear. |
| Puffball | Below the fort stairs | Dodge after the lilac spin begins. The roll accelerates along the original line and the whir stops at impact or the end of the run. |

Includes the game-ready rigs, Blender build scripts, sound and visual
effects, collision handling, development reviews and [NPC recipe](../../npc-recipe.md).
The short-arm Dumpling is the only version loaded in play.

All 67 tests, controller, obstacle, shortcut, changed-file lint and
whitespace checks passed. The route check reached the fort, respawned
and collected all 25 coins once. The full idle scene uses 1,267,848
triangles and 134 draw calls, including 55,910 triangles and one call
for Puffball's coat. These are scene counts, not a frame-rate benchmark.

Review first-time difficulty on the starting island. Hit points and
a level-completion objective for the narrator are future work.
The entries below record the experiments that led to this version.

## December 25 — include the approved coat in Git

Daniel chose to ship the approved peach coat with the original. This
supersedes the local-only decision below. Both Tiny GLBs and Rusty are
explicit exceptions to the character build ignore rule. The default is
`assets/character/tiny_troublemaker_fur.glb` (3,302,084 bytes). Use
`?tiny=original` to compare the baseline. The fur build script remains
available and the original file is unchanged.

Checked the Git assets, embedded model data and variant selection.
World 63 has a separate HTML entry outside the default build. No production
build or deployment was run. The repo warns that bundles can contain keys.
The full scene still uses 1,091,192 triangles and 127 cached calls with
fur, plus one during sparkles. No generated media, approval prompts,
command refusals, sandbox or firewall denials during this pass.

## December 25 — a bigger sound for Tiny

Daniel wanted more contrast between Tiny's size and his warning sound.
The new 430 ms Web Audio snarl drops into a chestier rumble with slower
flutter. In the first 200 ms of the 48 kHz audition the strongest frequency
fell from about 280 Hz to 115 Hz. Peak gain is unchanged. The patter after
the alert matches the previous preview byte for byte. The new local preview
is `assets/audio/sfx/preview-tiny-snarl.wav`.

Checked finite samples and a silent endpoint at 44.1, 48 and 96 kHz.
All four chase tests, ESLint and whitespace checks passed. No scene changes.
The full fur scene stays at 1,091,192 triangles and 127 cached calls plus
one during sparkles. No AI media, new approval requests, command refusals,
sandbox or firewall denials.

## December 25 — Tiny’s higher warning growl

Daniel heard a squeak in the bark. Replaced the upward pitch sweep with
a 340 ms higher, steadier growl with an irregular low flutter. Kept the
alert gain, trigger, running sounds and chase timing. The local Web Audio
preview is `assets/audio/sfx/preview-tiny-growl.wav`.

Verified finite samples and a silent endpoint at 44.1, 48 and 96 kHz.
The preview after the alert matches the prior patter byte for byte.
All four chase tests, ESLint and whitespace checks passed. Vite reported
the reload. No rendering changes. The full fur scene remains at 1,091,192
triangles and 127 cached calls plus one during sparkles. No AI media,
new approval requests, command refusals, sandbox or firewall denials.

## December 25 — a short bark and gentler paws

Replaced Tiny's alert squeak with a 265 ms synthesized bark that drops
into a little growl. The patter gain is down about 15% from .085 to .072.
The grass brush has a lower cutoff and the attack is softer. Chase timing,
distance falloff, music and Rusty's sounds are unchanged. The local Web
Audio preview is `assets/audio/sfx/preview-tiny-bark.wav`.

Checked the waveforms at 44.1, 48 and 96 kHz. The four chase tests, ESLint
and whitespace checks passed. The audio-only change keeps the full fur scene
at 1,091,192 triangles and 127 cached calls plus one during coin sparkles.
No AI media, new approval requests, command refusals, sandbox or firewall
denials during this pass.

## December 25 — Tiny notices Rusty

All three patrols now pause, hop and squeak when they spot Rusty. They
use the existing Running clip to chase him, pull up short and return to
the interrupted patrol. Contact remains harmless. The feet follow the
grass height with a small correction for the run clip's low stance.
Movement stays at least .35 units inside the home lawn. The plaza uses
the higher of the two overlapping lawns. Each runner keeps a clear way
back to its starting point, so hiding behind a spring or a tree can
break pursuit. They do not navigate around obstacles or cross bridges.

The Web Audio chirp plays once per encounter. A parked Rusty does not
repeatedly trigger it. Two soft paw sounds alternate at frames 6 and 16
of the 19-frame run. They fade with distance and stop when Tiny stops
or heads home. The local audition is `assets/audio/sfx/preview-tiny-patter.wav`.
No new runtime assets or AI media.

Tested the real clips on both models and all lawns at 15, 30, 60 and
120 fps. Ran `node --test tests/troublemakers.test.js`, the controller,
obstacle and shortcut checks, ESLint and whitespace checks. Daniel approved
`open 'http://localhost:5173/world-63.html?review=chase'`. Saved
`shots/b-1798181455050-4c059f7e.jpg` and `shots/b-1798181455089-fc8721d3.jpg`,
then removed the temporary review hook. Spawn submitted 1,003,266 triangles
and 85 calls. The full scene with fur remains at 1,091,192 triangles and
127 cached calls, plus one during coin sparkles. No command refusals,
sandbox or firewall denials.

## December 25 — working star springs

Both star caps and coils now move independently of their fixed bases.
Landing on a cap compresses it for 10 physics ticks and drives it back
through neutral in six more. Rusty bends his knees with the plate, launches
4.5 units above it even with jump released, and can still steer and flip.
The coil overshoots and settles. Landing on the star again repeats the bounce.
The spring never becomes a respawn checkpoint.

Daniel asked for two more audible rebounds after the initial boing.
The game synthesizes one continuous 0.59-second Web Audio effect on release,
with a softer, faster sweep each time. The local audition file is
`assets/spring-boing-preview.wav`. It is not a runtime dependency.
The envelope has three peaks at 44.1 and 48 kHz. No AI media was generated.

Tested both pads with side approaches, held and released jump, buffered
input, successive landings and a midair flip. Each release triggered one
sound. Checked the controller, obstacles, shortcuts, ESLint and whitespace.
Daniel approved `open 'http://localhost:5173/world-63.html?review=springs'`
twice. The first strip showed raised boots during compression. Sampling
the landing frames fixed that. The final views are
`shots/b-1798181068786-d8cbc01d.jpg` and `shots/b-1798181068853-5a83eec3.jpg`.
The temporary review code is removed. The sun shadow stays cached at rest
during the brief motion. Rusty's contact shadow tracks the cap.

The moving parts add nine calls and no triangles. With the local coat the
unculled scene totals 1,091,192 triangles and 127 cached calls, plus one
call while sparkles are visible. Spawn submitted 1,003,266 triangles and
85 calls. No command refusals, sandbox or firewall denials.

## December 25 — Tiny Troublemaker’s optional peach coat

Daniel initially chose to keep the fur GLB local. Both versions live in
`assets/character/`. Git tracks `tiny_troublemaker.glb` and the build
scripts. Run `./tools/blender.sh tiny` to make `tiny_troublemaker_fur.glb`
with embedded 1024 px maps. The build preserves the original when present
and recreates it from the Meshy source when absent. World 63 uses the coat
when available. Use `?tiny=original` for the baseline. If the coat file
is absent, the game falls back to the original even with `?tiny=fur`.

The coat follows `ref/Tiny_Troublemaker_Char_Sheet.png`. Directional
strokes, short tapered tufts and gentle edge lighting leave the eyes,
brows and mouth clear. The first pass was too pale and shaggy. Shorter
tufts and warmer color fixed the white patches in the second playtest.
Individual tufts can still catch light in close side views.

Each variant uses a single mesh and material shared across three patrols.
The coat adds 2,400 triangles per actor, from 17,382 to 19,782. The full
scene with fur has 1,091,192 triangles and 118 cached calls before culling,
plus one call during coin sparkles. The gameplay capture submitted
1,090,428 triangles and 117 calls. The original scene has 1,083,992
triangles with the same call count.

Verified the original files against Git and compared the original vertices,
UVs, skin, bind matrices and all three animation clips with the variant.
Checked indices and normalized weights. Tested Vite model selection with
both models and with the fur GLB excluded. Controller, obstacle, shortcut,
ESLint and whitespace checks passed.

Daniel approved `open 'http://localhost:5173/world-63.html?review=coat'`
twice. Initial gameplay and comparison captures are
`shots/b-1798180595660-46ef56af.jpg` and `shots/b-1798180595673-30ef345a.jpg`.
Final gameplay and comparison are `shots/b-1798180652677-e88c5d27.jpg`
and `shots/b-1798180652690-2ad09845.jpg`. Removed the temporary camera
hook. The Blender launcher was pre-approved and unchanged. No AI images,
command refusals, sandbox or firewall denials during this pass.

## December 25 — raised chin and occasional glances

Raised Rusty's resting chin three degrees to about five degrees above
level. A head and neck turn now starts 1.5–2.6 seconds into a quiet
interval. Rusty holds the glance for 0.4–0.85 seconds, returns to center
and looks the other way on the next glance. He waits 2.6–4.8 seconds
between looks and skips a glance if the toe taps are too close.
Movement and jumps fade the turn out and restart the wait.

The rig checks at 30, 60 and 120 fps covered alternating glances, short
holds, no overlap with the toe taps and movement interruptions. The two
toe lifts remained silent. Controller, ESLint and whitespace checks passed.
Daniel approved `open 'http://localhost:5173/world-63.html?review=glances'`.
I checked the rear and front views in `shots/b-1798180140131-d124be62.jpg`
and removed the temporary review hook. The close view submitted 551,811
triangles and 16 calls. Full scene totals remain 1,083,992 triangles and
118 cached calls before culling, plus one call during coin sparkles.
No generated assets, command refusals, sandbox or firewall denials.

## December 25 — two quiet toe taps

Removed the arm fold. Rusty relaxes his gloves at his sides, leans onto
the left leg, taps his right boot twice and glances ahead. The second tap
is smaller. The 2.8 s gesture plays over the breathing and tail loop.
It adds no audio, movement or collision changes. The first wait is five
seconds and each repeat follows a fresh 8–15 s pause.

Measured the skinned boots through the gesture. The right toe lifted
about .044 and .036 world units. The heel and planted sole moved less
than .003 world units. At 30, 60 and 120 fps the rig produced two taps
per gesture, no idle footsteps and correct delays and movement resets.
Controller, ESLint and whitespace checks passed.

Daniel approved `open 'http://localhost:5173/world-63.html?review=toe-taps'`.
I inspected the play and front views in `shots/b-1798179926039-42a98afa.jpg`
and removed the temporary review hook. The close view submitted 606,359
triangles and 33 calls. Scene totals remain 1,083,992 triangles and 118
cached calls before culling, plus one call during coin sparkles. No new
generated assets, command refusals, sandbox or firewall denials.

## December 25 — forward gaze and folded arms

Rusty now looks along the path, with the head marker about 2 degrees
above level instead of 18 degrees down. Relaxed the bent elbow, wrists
and fingers before the gesture. After five seconds at rest he folds his
arms with the right glove above the left, then opens them again. Both
poses keep the same breathing and tail motion. The old stretch supplies
the reference frame and duration only. The 8–15 second waits and movement
reset remain in place. The large gloves sit close together at the cuffs.

Daniel approved both narrator-free review commands,
`open 'http://localhost:5173/world-63.html?review=fold'` and
`open 'http://localhost:5173/world-63.html?review=arms'`. Compared four
poses in `shots/b-1798179595367-4eebca1b.jpg` and checked the transition
from two angles in `shots/b-1798179707091-e5f42c67.jpg`. Removed both
temporary review hooks. The last close view submitted 606,359 triangles
and 33 calls. The full scene remains at 1,083,992 triangles and 118
cached calls before culling, plus one call during coin sparkles.

Rig tests at 30, 60 and 120 fps passed for timing, movement interrupts,
jumping, gaze, planted feet and breathing and tail continuity. Controller,
ESLint and whitespace checks passed. No generated assets, command
refusals, sandbox or firewall denials.

## December 25 — gentle tail sway and relaxed hands

Rusty's tail now sways over the existing 3.6 s standing breath. Four
joints rotate in sequence so the brush follows the base. Each forearm
swings out slightly and the wrist follows with a small delay. The two
hands have different timing. All of this blends away when Rusty moves,
jumps or stretches. The breathing amplitude and stretch schedule are
unchanged.

The play-camera projection showed about 20 pixels of total side-to-side
travel at the last tail joint. Rig checks confirmed a continuous loop,
planted feet and no idle footsteps before and after stretching. Timing
and movement resets passed at 30, 60 and 120 fps. The controller, ESLint
and whitespace checks passed.

Daniel approved `open 'http://localhost:5173/world-63.html?review=tail'`.
I inspected both views in `shots/b-1798179268238-723c16d5.jpg` and removed
the temporary review hook. The close view submitted 606,359 triangles
and 33 calls. Scene totals remain 1,083,992 triangles and 118 cached
calls before culling, plus one call during coin sparkles. No generated
assets, command refusals, sandbox or firewall denials.

## December 25 — stronger standing breath

Increased the chest and shoulder offsets by 50% on all axes. The breath
still takes 3.6 seconds. At the 1672 × 941 play camera the left shoulder
now moves about 2.7 pixels, up from 1.8. The motion remains subtle in the
rear view. No extra gesture or tail motion in this pass.

The rig checks confirmed a smooth loop and planted hips and feet before
and after a stretch. At 30, 60 and 120 fps the five-second delay, random
8–15 s waits and movement resets still passed. Controller, ESLint and
whitespace checks passed. Daniel approved
`open 'http://localhost:5173/world-63.html?review=standing'`.
I inspected `shots/b-1798178936636-294369aa.jpg` and removed the temporary
review hook. The normal play view submitted 1,005,870 triangles and 83
calls. Scene totals remain 1,083,992 triangles and 118 cached calls before
culling, with one extra call during a coin burst. No generated assets,
command refusals, sandbox or firewall denials.

## December 25 — breathing between stretches

Rusty's relaxed pose now loops through a 3.6 s breath. His upper spine
rises slightly and his shoulders follow, with a longer exhale. The motion
uses the existing rest blend, so it eases out when Rusty moves, jumps or
stretches. The GLB and stretch schedule are unchanged.

Measured the rig before and after a stretch. The shoulders travel about
0.8% of Rusty's height and the hips and feet remain planted. Checks at
30, 60 and 120 fps confirmed the five-second delay, 8–15 s waits and
movement resets. Controller, lint and whitespace checks passed.
Daniel approved `open 'http://localhost:5173/world-63.html?review=breath'`.
I inspected `shots/b-1798178729150-094579be.jpg` and removed the temporary
capture hook. The close view submitted 606,359 triangles in 33 calls.
The scene remains at 1,083,992 triangles and 118 cached calls before
culling, plus one call during coin sparkles. No new generated assets,
command refusals, sandbox or firewall denials.

## December 25 — Rusty's idle stretch timing

Rusty holds the relaxed first frame of Idle_03 for five seconds while
stationary on the ground. He then performs one full 4.27 s stretch and
rests for a fresh random 8–15 s after it ends. Movement or leaving the
ground cancels a stretch and resets the wait. The existing animation
blend eases interruptions. The map pauses the timer along with gameplay.
The standing pose is still between stretches. No changes to the GLB,
controller, movement speeds, footsteps or coin effects.

Verified on the real rig at 30, 60 and 120 fps with controlled random
draws for short, long and midpoint waits. Checked walking, running,
small movements, jumping, mid-stretch cancellation and no idle footsteps.
Controller, ESLint and whitespace checks passed. Daniel approved
`open 'http://localhost:5173/world-63.html?review=rest'`. The game strip
`shots/b-1798178581189-646bc84d.jpg` shows the same pose at 4.9 and
9.5 seconds with the full stretch between them. The temporary capture
hook was removed. The close view submitted 606,359 triangles in 33 calls.
Scene totals remain 1,083,992 triangles and 118 cached calls before
culling, with one extra call during the coin burst. No generated assets,
command refusals, sandbox or firewall denials.

## December 25 — longer gold sparkle fade

Kept the seven glints and quick outward burst. Each glint is about 20%
larger with a stronger halo and lasts 380–500 ms, up from 280–380 ms.
Sound and character animation are unchanged. The full scene remains at
1,083,992 triangles and 118 cached calls before culling, with one extra
call while sparkles are visible. The last capture frame submitted
983,600 triangles in 82 calls.

Daniel approved `open 'http://localhost:5173/world-63.html?review=glints'`.
I inspected the fresh game strip `shots/b-1798178308837-05888695.jpg` at
contact and 85, 295 and 405 ms, then removed the temporary review hook.
All 25 simultaneous bursts cleared by 500 ms at 30, 60 and 120 fps.
ESLint and whitespace checks passed. No generated assets, command
refusals, sandbox or firewall denials.

### Rusty's idle trigger

Checked the real rig and mixer. Idle_03 starts at spawn and loops every
4.27 seconds. Its clock keeps advancing through movement and jumps.
When grounded below 1.47 units/s, Rusty blends back into the current
phase, reaching about 95% idle 0.23 seconds after a full stop. There
is no wait before the stretch, so short pauses can reveal it mid-motion.
This was a diagnostic check only. A delay before the stretch remains an
option for a future tuning pass.

## December 25 — gold pickup burst and softer chime

Each coin now releases seven small gold glints at its center. They drift
apart, rise and disappear over 280–380 ms. One instanced batch adds a
single call while active and 14 triangles per fresh burst. The initial
scene stays at 1,083,992 triangles and 118 cached calls before culling.
Active bursts replace heavier coins, with at most 119 calls. The last
frame of the first-coin review submitted 983,600 triangles and 82 calls.

I retuned the two strikes in the existing recording to about 980 and
1,960 Hz, rounded the first attack and gave the second a quiet harmonic
tail. The sound lasts 320 ms. The music and movement sounds are unchanged.
Local code-rendered auditions under `assets/audio/sfx/` are
`preview-coin-sparkle.wav` and `preview-coin-sparkle-row.wav`.
No new generated media from Sound or image generation.

Daniel approved `open 'http://localhost:5173/world-63.html?review=gold'`.
I checked the game's four-frame capture `shots/b-1798177788269-daf4a32c.jpg`
at contact and 85, 190 and 295 ms, then removed the temporary review hook.
No command refusals, firewall or sandbox denials. Controller, lint and
whitespace checks passed. At 30, 60 and 120 fps, all 25 pickups could
overlap without duplicates or lingering sparkles. Simulated Web Audio
checks passed, including three rapid pickups without clipping. The live
sound balance still needs a listening pass.

## December 25 — 25 spinning coins

Removed six of 31 coins (19.4%) from the denser groups, including one
of a nearly overlapping pair. The longer jump arc retains both ends and
its middle marker. The remaining coins turn in place every five seconds
and show the raised question mark on both sides. During play they receive
shadows but no longer cast a fixed silhouette into the cached shadow map.
The full scene with both faces, Rusty and three patrols has 1,083,992
triangles and 118 cached calls before culling, within the 2M and 300 limits.

Raised the existing sample's pitch another 6% and gave the upper octave
a slightly stronger, longer attack at the same .16 gain. The untracked
auditions are `assets/audio/sfx/preview-coin-bright.wav` and
`assets/audio/sfx/preview-coin-bright-row.wav`. No new generated assets.

Daniel approved updating `tools/check-controller.js` for the new count and
rotation. Controller, obstacle, shortcut, ESLint and whitespace checks
passed. At 30, 60 and 120 fps the coins completed a full turn in five
seconds. Ray tests hit the stamp on both sides. Simulated Web Audio
verified 25 unique pickups, mute, movement sounds and both tracks.
Three rapid pickups stayed below clipping. Vite reported the reload.
Visual pacing and the final mix still need a live playtest. No command
approval prompts, refusals, sandbox or firewall denials.

## December 25 — brighter gold coin pickup

World 63 now pitches the existing coin sample up 32% and blends in a
quiet, slightly detuned reflection 13 ms later. A brief octave shimmer
accents the attack. The sound still lasts 320 ms at .16 gain. The
recording, music, jump and footsteps are unchanged.

The local previews are `assets/audio/sfx/preview-coin-gold.wav` and
`assets/audio/sfx/preview-coin-gold-row.wav`. I also re-rendered the
previous `assets/audio/sfx/preview-coin.wav` from the original recording
because the simulated channel copy had left that preview silent.
The first strike moved from roughly 785 to 1,035 Hz. Three overlapping
pickups stayed below clipping at both 55 and 165 ms spacing.

Simulated Web Audio checks passed for 31 pickups, duplicate suppression,
mute, suspended and hidden playback, both tracks and movement sounds.
ESLint and whitespace checks passed. Vite reported a reload. The new
balance still needs a listen in live play. No new generated assets,
approval prompts, refusals or sandbox or firewall denials. The scene
remains at 1,066,816 triangles and 118 cached calls before culling,
within the approved 2M triangle limit.

## December 25 — coin pickups and Sly-Sneaky-March

[World 63](http://localhost:5173/world-63.html) now defaults to
Sly-Sneaky-March. [Cloud-Hopping](http://localhost:5173/world-63.html?music=cloud)
remains available at the same .21525 gain. The game uses the existing
`public/audio/coin.wav` at .16 gain, with a 1 ms fade-in and a soft cutoff
at 320 ms in memory. The source file is unchanged. Each new pickup fires
one sound. A 55 ms minimum spacing separates overlapping pickups.

The local audition is `assets/audio/sfx/preview-coin.wav`. Simulated Web
Audio with the actual files verified all 31 pickups, repeat suppression,
simultaneous pickups, mute, hidden and suspended audio, and both music
selections. The lower jump and soft step waveforms still matched their
previews. Controller, ESLint and whitespace checks passed. Vite reloaded
the changes. The balance in live play remains to be heard. No new
generations, approvals, refusals or denials. Counts remain 1,066,816
triangles and 118 cached calls before culling.

## December 25 — extra-soft footsteps and lower music

Daniel chose the second soft grass preview for all surfaces. World 63
now prepares its six contacts at 48 kHz in Web Audio and plays them in
sequence at the existing animation contacts. The original generic run
recording remains in the repo but is no longer loaded. Music gain for
both tracks fell another 18%, from .2625 to .21525. Jump settings and
the .14 step gain control are unchanged.

Simulated playback with both tracks matched the six approved contacts
within .01 dB each, with waveform correlations above .99999. The local
check rendered `assets/audio/sfx/preview-final-grass.wav` for comparison.
The lower jump preview, mute and duplicate-step guard checks passed.
ESLint and Git whitespace checks passed. Vite reloaded both changed
modules. Final listening balance on the box remains unverified. No new
Sound generations, command approvals, refusals or denials. Scene counts
remain 1,066,816 triangles and 118 cached calls before culling.

## December 25 — second grass edit

Daniel preferred the soft preview and wanted a slightly gentler attack.
The local `assets/audio/sfx/preview-grass-softer.wav` edit eases the
first 22 ms of each contact and blends in 39% low-pass filtered audio.
Compared with the soft preview, peak level fell 2.0 dB and RMS fell
1.3 dB. All six contacts remain within 0.1 ms of their previous timing.
The game still uses the generic run. No new generations, approvals,
refusals or denials. Scene counts remain 1,066,816 triangles and 118
cached calls before culling.

## December 25 — softer grass auditions

Daniel heard a sharp, dirt-like edge in the grass sound. The local
`assets/audio/sfx/preview-grass-soft.wav` edit eases in the first 15 ms
of each of the six original Web Audio contacts and softens the treble
with a blend of dry and low-pass filtered audio. Peak level fell 4.9 dB
and overall RMS fell 3.5 dB. Contact timing is unchanged.

OpenAI Sound also returned a separate fresh-grass audition for download,
`music-4.5s-1c1a1a2b012d.wav` (864,044 bytes, task
`audiogen_6b2dfa9d2c69ba8ae2382c88a12e20f6`). This take has not been
auditioned or imported here. The generic run remains active in the game.
No new command approvals, refusals or denials. Counts remain 1,066,816
triangles and 118 cached calls before culling.

## December 25 — quieter footsteps

Daniel approved the jump and found the steps too prominent. Footstep
gain dropped from .21 to .14 (one third lower, about −3.5 dB). The
generic recording remains active on every surface. Music and both jump
sounds are unchanged. Simulated playback verified 20 contacts, mute,
both track levels and both jump waveforms. ESLint and whitespace passed.

The local previews are `preview-quieter-run.wav` and `preview-grass-only.wav`
in `assets/audio/sfx/`. The latter is the grass excerpt of the original
Web Audio demo. The separate OpenAI Sound grass audition below was
retrieved for comparison only. No new generations, approval requests
or denials. Counts remain 1,066,816 triangles and 118 cached calls
before culling.

## December 25 — recorded run and quieter music

Daniel saved the generic OpenAI Sound recording as
[`generic-run.wav`](../../../assets/audio/sfx/generic-run.wav). The original
691,244-byte stereo WAV is tracked unchanged. World 63 decodes it once
and uses its ten contacts in sequence for every surface. Each 165 ms
slice has short edge fades and a shared stereo peak adjustment. Rusty's
animation controls the timing so the recording stops advancing between
steps and in the air. This replaces the synthesized boot sample below.
The local preview is `assets/audio/sfx/preview-recorded-run.wav`.

Both jumps use the approved lower Web Audio sweep. The separate OpenAI
jump candidate was not present in the project. Both music tracks now
use .2625 gain, down 25% from .35. Effect gain controls are unchanged.

Simulated Web Audio with the actual PCM files verified 20 consecutive
contacts, ten distinct slices, fades, mute, both music levels and a
sample-for-sample match with the lower jump preview. ESLint and whitespace
checks passed. Listening balance on the box remains unverified. No new
Sound generations, approval requests, refusals or sandbox or firewall
denials. Rendering remains at 1,066,816 triangles and 118 cached calls
before culling.

## Lower jump pitch

Daniel asked for a slightly lower jump. Both in-game takeoffs now use a
Web Audio sweep transposed down two semitones. The 225 ms base length,
.17 gain and 1.17× double-jump rate are unchanged. The local audition is
`assets/audio/sfx/preview-jump-lower.wav`. The sample and pitch checks,
ESLint and whitespace checks passed.

OpenAI Sound returned a separate lower-register candidate for download,
`music-0.5s-2620d25f1a55.wav` (96,044 bytes, task
`audiogen_6b2df82a2b79e0775ed66bec90e09901`). It has not been imported
or auditioned here. Scene counts remain 1,066,816 triangles and 118
cached calls before culling. No new approvals, refusals or denials.

## One sound for all surfaces

Daniel asked for one generic running sound for now. The game uses one
150 ms Web Audio boot sample on every surface. The footfall timing still
comes from the active animation. Each step varies slightly in pitch and
level. The previous material banks and collision tags are gone. Jumps and
music are unchanged. The local preview is `assets/audio/sfx/preview-generic-run.wav`.

OpenAI Sound also returned a 3.6 s comparison recording,
`music-3.6s-9517daad7490.wav` (691,244 bytes, task
`audiogen_6b2df78ed39036b8c32909c22950c8dc`). Daniel is handling the
download. The recording has not been auditioned or imported here.

Simulated Web Audio verified that 16 contacts use one buffer, the repeat
guard suppresses duplicates and both jumps share a different buffer.
Controller, obstacle, shortcut, ESLint and whitespace checks passed.
Geometry remains at 1,066,816 triangles and 118 cached calls before
culling. No new commands required approval, and no refusals, sandbox
denials or firewall blocks occurred.

## Original surface-specific version

December 24, 2026 · Follow-up to [Session 6](../session-6.md)

Daniel approved local Web Audio for Rusty's jump and footsteps. The game
prepares 16 short mono buffers once when audio starts. There are no extra
audio requests or packages. The settings in [tuning.js](../../../src/world63/tuning.js)
are .17 for jumping and .21 for the peak step level. Cloud-Hopping stays
at .35. M now mutes the whole mix. Hidden tabs fade out and suspended
contexts drop movement sounds so they cannot pile up behind the unlock prompt.

## Sounds and trigger points

- One original 225 ms rising pop plays on accepted takeoff. The second
  jump uses the same buffer at 1.17× playback speed. Buffered jumps wait
  for takeoff. A rejected press makes no sound.
- Grass 1–5 combine a soft impact with a rustling brush. Stone 1–5 add
  a sharper sole tap. Wood 1–5 use a hollow knock for bridges and ramps.
  Each buffer runs 170 ms. Selection excludes the previous sample for that
  surface. Pitch and level vary slightly and walking is quieter.
- Measured Rusty's skinned boots in the two 30 Hz clips. The dominant
  animation triggers contacts at frames 2 and 16 when walking and 6 and
  15 when running. A 130 ms guard suppresses duplicate hits during blends.
  The controller reports the current support and accepted jumps. No movement
  values, animation keys, NPCs, collision dimensions or scenery changed.
- Island paths use the grass bank, including packed dirt. Slabs, stairs
  and other hard objects share the stone bank. The exact material on
  unusual contacts such as a spring or fence post is an approximation.
- Local untracked previews under `assets/audio/sfx/` are `preview-jump.wav`
  (jump then double jump) and `preview-running.wav` (six contacts each on
  grass, stone and wood). The game synthesizes its own buffers from
  [effects.js](../../../src/world63/effects.js).

## Checks and permissions

The real rig and controller with simulated Web Audio produced 7 walking
and 18 running contacts in four seconds each on all three materials at
30, 60 and 120 fps. Tests covered non-repeating samples, idle and airborne
silence, both jumps, rejected third press, buffered takeoff, blocked audio,
mute and hidden tabs. All 314 supports have a surface label. Controller,
obstacle, shortcut, ESLint and Git whitespace checks passed. Vite reported
the live reload. The final balance against the music still needs a listening
pass on the box. Scene counts remain 1,066,816 triangles and up to 118
cached frame calls before culling, with 83 calls at spawn in Session 6.
Audio adds no rendering work.

The owner approved `git merge --no-edit origin/main` to bring in the revised
audio permissions at `fd7331f`. The built-in Sound tool produced one unused
0.5 s jump candidate (task `audiogen_6b2df4f9877dda5cdc5ecec794f571c9`).
It returned links to the WAV and companion data. The resource reader
reported “Unknown resource” for the WAV, so neither file could be saved
locally. No shell download was attempted. Daniel then explicitly selected
Web Audio for both effects. No command refusals, firewall or sandbox
denials, new images, music generation, production builds or narrator sessions.

## OpenAI Sound footstep auditions

Daniel requested three standalone WAV downloads for comparison. Each
4.5-second clip is 864,044 bytes. The prompts requested six isolated
running contacts per surface with room to cut between them.

| Surface | WAV returned by Sound | Task |
| --- | --- | --- |
| grass | `music-4.5s-c1801a86af6a.wav` | `audiogen_6b2df72b43010a98cfa5ca1b819b306b` |
| stone | `music-4.5s-62eb89697361.wav` | `audiogen_6b2df7195fa271c75f3341c2b24db510` |
| wood | `music-4.5s-ccb4099c4ebf.wav` | `audiogen_6b2df732e2ec1f4e539a463a843de883` |

Sound returned temporary download links and matching data files. Daniel
is handling the downloads. No shell downloads or audio imports were made.
The clips have not been auditioned here. The Web Audio effects remain
active and the rendering counts above are unchanged. No new approvals,
refusals or firewall or sandbox denials during this follow-up.

## December 25, 2026 repository sync

Fetched and pulled `origin/main` into `codex/npc-63`. The branch advanced
from `afb58c7` to `f41ce3c` without conflicts. The only incoming file was
`prompts/session-7.md`. The two existing untracked files were left alone.
No game changes or outstanding merge issues. Triangle and draw-call
counts were not measured during this Git-only session. No images or
sounds were generated. No commands required manual approval, and no
commands were refused or blocked by the sandbox or firewall.

## December 26, 2026 — Session 9 preflight

The filenames in the pull are reversed. I checked the silhouettes and faces
in World 63 before assigning the rigs. The lilac spiked ball matches
`ref/Puffball-Small-Arms-Front.png`. Leave the files in place and map by
content. Dimensions below are X/Y/Z in glTF, +Y up. Both have an identity
transform, origin at the centre of their bounds, face toward +Z, and one
double-sided metallic/roughness material with three 2048² maps (JPEG colour,
PNG packed surface and normal).

- **Angry Dumpling** in `ref/meshy/puffball.glb` has 19,071 triangles,
  1.000 × .716 × .711. Eleven connected pieces after matching coincident
  positions. Feet and fists are separate. The slender upper arms join the
  dough, the pleats belong to the crown and the face has separate inserts.
  207 boundary edges, one repeated directed edge, 37 faces opposing their
  mean vertex normal. No zero-area triangles. Pin the inserts and surrounding
  skin to one rigid face control. Blend each shoulder into the body, carry
  its fist with the arm, let the pleats follow the squash.
- **Puffball** in `ref/meshy/angry_dumpling.glb` has 22,662 triangles,
  1.000 × .986 × 1.000. Nine pieces including separate mitts, feet and eye
  parts. Brows, cheeks and frown are in the main shell. 358 boundary edges,
  13 repeated directed edges, 533 opposing normals and no zero-area faces.
  The spikes and shards need replacement. Preserve the central face and
  the four little limbs, round the exposed shell and grow a longer coat
  there than on the mitts and feet. No independent top ornament.
- Neither needs a humanoid rig or wholesale hole filling. Use a planted
  Root, a mobile Body, volume-preserving Squash, rigid Face, paired Arm
  and Foot controls. Keep feet independent of compression and use one
  airborne interval for lift, horizontal travel and turns.

Initial Three.js source turntables in `shots/` are
`b-1798345809919-2a7a1c5b.jpg` and `b-1798345810080-4dbae164.jpg`.
The spring obscured part of these views. Use clear lanes for comparisons.

## December 26, 2026 — Session 9, two harmless hopping patrols

### Where to play

- **Angry Dumpling** stomps across island 9 on the flag terrace, past the
  orange blocks and before the short stone stairs. The route runs from
  (−8.57, 13.49) to (−8.42, 14.34) in world X/Z. Height .57.
- **Puffball** bounces along island 57 on the fenced path just below the
  final fort stairs, from (13.83, −3.94) to (12.9, −3.1). Height .49
  before fur. Change either height in `src/world63/hoppers.js`.

Both take three hops, make a low airborne half-turn and rest in the
settled pose for .50 or .62 seconds. No separate idle clip. No new
colliders, damage, pursuit, sound, or changes to Tiny's movement. Left
Rusty, the course, narrator, music and old game alone.

### Assets and motion

`tools/blender.sh` gained three named modes in its own commit `b22a823`.
`characters/hoppers.py` builds eight-bone Blender armatures and a 60 Hz
Hop action per character. It samples the keyed poses into the source GLB
layout. Rebuilding both outputs produced identical Git object IDs.
The originals and all six embedded source maps are unchanged. Added
exceptions in `.gitignore` for the two finished models.

- `assets/character/angry_dumpling.glb` is 8,217,724 bytes. Only moved
  the source mesh up to ground the soles. The 48-frame stomp launches
  at 14 and lands at 30. Peak lift is .162 world units. The pleats squash
  with the body and the fists swing with the blended upper arms. He can
  wind up, lean, jab or body-check. Extreme shoulder rotation needs a
  deformation check at the fused join. No elbow, wrist or crown controls.
- `assets/character/puffball.glb` is 19,630,276 bytes. The 64-frame hop
  launches at 11 and lands at 45. Peak lift is .344 world units. The mitts
  can spread or swat, and Body can twist or lunge. Very wide swings may
  reveal where the detached mitts overlap the torso. No articulated
  fingers or independent facial expression on either character. Move Root
  for a full-body lunge, or key the feet explicitly if moving Body alone.

`characters/puff_coat.py` projects the spiky shell onto an ellipsoid
outside the face, blends normals and reduces normal-map strength. This
retains the cheek, brow and mouth geometry while letting the coat define
the outline. The first try looked coarse and sparkled. Revision one used
finer, denser locks and removed alpha-to-coverage. Revision two cleared
a remaining chin shard, combed out the equatorial ridge and softened the
shading. Shipped revision two. The short arm tips still look a little
mottled up close and the coat is darker in shade than the white-background
art. No visible tearing, facial wobble, bald gaps or drifting in the
review sheets. Small grass blades can cross the toes. The only newly
made texture is the script-drawn 256² RGBA lock mask embedded in Puffball.
No AI-generated media, standalone images, sound files or video assets.

### Runtime and checks

`src/world63/patrol.js` loads both hoppers alongside Tiny.
`src/world63/hoppers.js` uses the clip's takeoff and contact times to
gate travel and turning. The original route grazed the clearance margin
at a stair corner. Shifted and shortened it. Minimum edge insets are
.545 and .987, with .483 and .627 clearance to higher footprints.
Each ankle samples the turf independently. The check uses the same grass
function as the scene, so sub-centimetre differences from the tessellated
surface are possible.

`src/world63/play.js` dispatches the development-only `review=hops`
mode to `src/world63/hop-review.js`. The review warms the shadows, disables
frustum culling for three count frames, then restores culling. These
measurements include both postprocessing passes and exclude transient
coin sparkles. A burst adds one call.

| Full scene | Triangles | Draw calls |
| --- | ---: | ---: |
| Before, including three peach Tinys | 1,091,196 | 127 |
| Both new bodies, coat hidden | 1,132,929 | 129 |
| Both finished NPCs | 1,188,917 | 130 |
| Puffball fur alone, 27,994 locks | 55,988 | 1 |

Ran the controller, obstacle and shortcut scripts, all four Troublemaker
tests and four new tests in `tests/hoppers.test.js`. All passed. The new
tests load the shipped skins and clips, check foot positions through two
turns at 30 and 60 fps, route clearance, weights, loop closure, volume and
rigid face scale. ESLint on the changed JS and Git whitespace checks passed.
The game rendered two full turns per character per rate at fixed steps.
Reviewed saved contact sheets, not real-time playback or a frame pacing
benchmark. An earlier review waiting on animation frames stalled, so the
final review samples each simulation time directly. See `docs/npc-recipe.md`
for the repeatable workflow and limits.

### Local review frames

All files below are in `shots/` and stay untracked.

| View | First | Second |
| --- | --- | --- |
| Original Puffball, close / gameplay | b-1798346365980-77434d22.jpg | b-1798346365997-2e393bdd.jpg |
| Final Puffball, close / gameplay | b-1798346366017-a4cdba95.jpg | b-1798346366037-fee067f2.jpg |
| Dumpling, front / side | b-1798346366062-ce1225d3.jpg | b-1798346366090-33fd8afa.jpg |
| Dumpling, 30 / 60 fps | b-1798346366477-a6471036.jpg | b-1798346367379-b87d6156.jpg |
| Puffball, front / side | b-1798346367417-29867f10.jpg | b-1798346367451-79836740.jpg |
| Puffball, 30 / 60 fps | b-1798346367878-11bb53a5.jpg | b-1798346368590-26e04d80.jpg |

### Git and permissions

Started clean apart from the two existing untracked files
`assets/spring-boing-preview.wav` and `tools/dev.sh`. Left both alone.
Updated main to `fc144c7`. Creating `codex/npc-63` failed because the
branch already existed locally. The cached origin ref also had the old
sync note, but the push reported a new remote branch. Git stopped the
pull on divergent histories. The owner approved
`git merge --no-edit main` on the feature branch to preserve that note
and bring in main. The owner also approved
`open 'http://localhost:5173/world-63.html?review=hops'` twice, including
the final route recheck. Git, the Blender wrapper and dev server otherwise
used pre-approved commands. No rule refusals, sandbox or firewall denials.
No package changes, production build, live narrator session or PR.

## December 26–27 — Short-arm Dumpling comparison

Pulled the owner's two uploads on the NPC branch. This time the filename
matches the character. `ref/meshy/angry_dumpling_sa.glb` and
`ref/AngryDumpling-Front_SA.png` are untouched. The model faces +Z with
a centred origin and measures 1.000 × .813 × .931. It has 18,700 triangles,
ten components, 392 boundary edges, 43 faces opposing their average
normal and no zero-area faces. Both mitts and feet are separate.
One two-sided material uses three 2048² maps.

Added the named build mode in wrapper commit `689c634`. Run
`./tools/blender.sh angry_dumpling_sa` to rebuild the playable GLB
in `assets/character/` (8,840,748 bytes). The asset is tracked like the
other playable NPCs. `characters/hoppers.py` places the shoulder pivots
inside the mitts and shifts the feet forward to fit the new proportions.
The face has its own mask. Preserved the original triangles and texture
bytes. The 48-frame stomp matches the long-arm variant's world-space
height, timing and lift. Slightly wider shoulder swings make the mitts
visible in motion. The little arms suit a swat or wind-up but have very
little reach.

The normal page still plays the original. Use
`/world-63.html?dumpling=short` for the same flag terrace route with
one short-arm Dumpling. The play, patrol and hopper modules select just
one asset for normal play. The development-only `?review=dumpling` mode
in `hop-review.js` loads both, captures matching angles one at a time,
then returns to the short-arm game. The short arms give the body a
rounder outline, though they are harder to read at gameplay distance.
The new model also has larger pleats and a lower face, so arm length is
only part of the visual difference.

Full warm scene counts and local captures in `shots/` follow.

| View | Capture | Triangles | Calls |
| --- | --- | ---: | ---: |
| Long arms | b-1798347556508-c7bdd010.jpg | 1,188,917 | 130 |
| Short arms | b-1798347556578-9954078a.jpg | 1,188,546 | 130 |

The close comparison is `b-1798347556591-a5b0fb53.jpg`, gameplay distance
is `b-1798347556607-7d77700f.jpg`, and front and side hops are
`b-1798347556636-ac78349b.jpg` and `b-1798347556666-cdecad68.jpg`.
No visible arm separation or face smearing in the sampled frames.
All ten hopper and Troublemaker tests passed, including two turns at
30 and 60 fps for the new rig. All three GLBs rebuilt byte-for-byte.
ESLint on the changed JS and Git whitespace checks passed.

Owner approved `open 'http://localhost:5173/world-63.html?review=dumpling'`.
No other manual approvals, command refusals, sandbox or firewall denials.
No new generated artwork or sound. The existing untracked files are
untouched.

## December 27 — Landing squish and rear fold inspection

Added a 190 ms Web Audio effect in `src/world63/effects.js` for both
Dumplings. A soft impact, filtered air and falling then rising squeak
follow the landing. Playback speed varies slightly. Pivots play at 58%
gain and 10% faster. Gain starts at .14 in `tuning.js` and fades to zero
by seven world units. The existing master mute and hidden-page gate apply.
`patrol.js` passes the listener and effects to `hoppers.js`. The contact
test uses the clip's landing time and skips the idle. Puffball remains
silent. No change to music or the Troublemakers.

`tests/hoppers.test.js` verifies one sound per landing through four legs
at 15, 30, 60 and 120 fps. All 11 hopper and Troublemaker tests passed.
Checked finite audio with zero endpoints at 44.1, 48 and 96 kHz. The
local, untracked code-rendered audition is
`assets/audio/sfx/preview-dumpling-squish.wav` (three hops and a pivot).
No generated artwork, remote audio, or new runtime media files.

Added rear views to `src/world63/hop-review.js`. The short-arm model has
a small oval at the end of one fold and a groove terminating in a dent
next to it. These are present at rest in the Meshy source. All 11,203
positions match the rigged bind mesh to within 0.00000004 after grounding.
Indices, UVs, normals and all source maps are byte-identical. No geometry
change made. The exact cause during model generation is unknown.

The owner approved another
`open 'http://localhost:5173/world-63.html?review=dumpling'`.
See `shots/b-1798347738865-d10b3b76.jpg` and
`shots/b-1798347738884-373e5d83.jpg` for both backs through the hop.
The full scene remains at 1,188,546 triangles and 130 calls with short
arms, 1,188,917 and 130 with long arms. No other manual approvals,
rule refusals, firewall or sandbox denials.

## December 27 — Compare the intended rear silhouette

Pulled the owner's rear artwork at `00acf88`. Compared
`ref/AngryDumpling-Back.png` and `ref/AngryDumpling-Rear-135.png` with
the two rear captures above. Both drawings have rounded folds clustered
at the crown and a continuous convex surface below them. The short-arm
mesh extends a fold into an oval on the viewer's left and a deep curved
groove on the right. Neither appears in the drawings. The owner supplied
only the front view to Meshy, so the missing angle plausibly explains the
mismatch. The exact generation step that introduced it is unknown.

Comparison only. No model or game changes, new captures, generated media,
manual approvals, refusals, sandbox or firewall denials. Existing full
scene counts remain 1,188,546 triangles and 130 calls with short arms,
1,188,917 and 130 with long arms.

## December 27 — Repair the short-arm crown

With the owner's go-ahead, rebuilt the back of the short-arm Dumpling
from the two rear drawings. Smoothing the original overlapping surfaces
exposed holes. Instead, `characters/dumpling_back.py` replaces the oval
and dent with a rounded panel, stitches its 155-point rim, bridges two
open side seams and reuses dough from the original texture. The outer
side pleat is still visible from an angle. The repair is specific to this
source and leaves unrelated openings in the original mesh alone.

Hooked the repair into `characters/hoppers.py` before skinning, rebuilt
`assets/character/angry_dumpling_sa.glb` and updated `docs/npc-recipe.md`.
No change to the source, long-arm default, bones, attack options, hop,
route or squish. Two final Blender builds produced identical bytes. All
8,228 front and non-body vertex records, all 13 animation tracks, inverse
binds and embedded images match the previous game model exactly. All
39 tests and the controller, obstacle and shortcut checks passed.

Final game captures in `shots/` include the matched before/after
`b-1798348414156-ad1ad149.jpg`, back `b-1798348413881-59a023d7.jpg`
and rear three-quarter `b-1798348413902-14bda986.jpg` at rest, in the air
and on landing. The temporary comparison setup was removed. No new
generated art or sound. The model stays at 18,700 triangles. Full scene
before and after with short arms is 1,188,546 triangles and 130 calls.
Long arms remain at 1,188,917 and 130.

Approved commands were
`open 'http://localhost:5173/world-63.html?review=dumpling&rear-check'`
and `open 'http://localhost:5173/world-63.html?review=dumpling'`.
No rule refusals, sandbox or firewall denials.

## December 27 — Softer lilac coat for Puffball

Rebuilt `assets/character/puffball.glb` with `characters/puff_coat.py`.
The Blender script draws a new embedded 256 × 256 lilac lock PNG with
128 fine curved fibres. Mirrored curls and gentle waves across nearby
roots break up the straight comb lines. Lighter lilac and a smaller
difference between roots and tips reduce the wiry texture.

Blended tufts exposed triangles on the shell. Kept the masked material
and reduced the dark creases that screen-space occlusion put between
hairs. Only Puffball's coat tags the half-float target in
`src/world63/hoppers.js`. The composite in `src/world63/render.js`
filters tagged neighbours and keeps contact shade nearer the roots.
Updated `docs/npc-recipe.md`. Captures with the coat hidden matched
byte for byte before and after the composite change. Toe tips still
have light flecks up close. The arms look a little coarser than the body.

The two final Blender exports matched byte for byte. Body and face
geometry, skin weights, original maps, bones, inverse binds and all
13 hop tracks matched the prior model. The route and attack options are
unchanged. All 39 tests, controller, obstacles, shortcuts, ESLint on the
changed JS and whitespace checks passed. The review exercised both
turns at 30 and 60 fps. No live frame-rate benchmark.

Full scene with the default Dumpling went from 1,188,917 to 1,188,839
triangles, still 130 calls. With the coat hidden it was 1,132,929 and
129. The coat alone now costs 55,910 triangles and one call for 27,955
tufts. The filter takes four additional texture samples on tagged pixels.

Local game captures under `shots/` include the matched coat comparison
`b-1798348809646-55972f47.jpg`, rear `b-1798348809661-91935a8e.jpg`,
gameplay `b-1798348844585-368652b2.jpg`, front and side strips
`b-1798348845718-55f38a53.jpg` and `b-1798348845755-48b4f0f8.jpg`,
and both turn sheets `b-1798348846271-307b86b0.jpg` and
`b-1798348847442-61dfaa7f.jpg`. No other new artwork or audio.

The owner approved
`open 'http://localhost:5173/world-63.html?review=hops&coat-check'`.
The temporary comparison initially failed to load with a missing import
and missing terrain data. Fixed the comparison, captured both versions,
removed the temporary setup and confirmed all 15 standard review frames
saved. No rule refusals, sandbox or firewall denials.

## December 27 — Grumpy Cube on the plaza

Pulled the owner's artwork and mesh at `37b69ee`. The front reference
shows a rounded blue cube with short arms, two feet and a scowl. The
unrigged `ref/meshy/Grumpy_Cube.glb` faces +Z with a centred origin,
1.000 × .902 × .868 dimensions, 12,099 vertex records and 20,990 triangles.
Its two arms, one foot and eye/brow inserts are separate. The positive-X
foot is fused to the body. The Blender wrapper's new named build is its
own commit, `0d57319`.

Added `characters/grumpy_cube.py`, extended `characters/hoppers.py`
and tracked `assets/character/grumpy_cube.glb` via `.gitignore`. The
eight-bone skin uses rigid eyes and surrounding facial skin, swinging
mitts and a blended ankle. The 60 Hz WaddleSlam clip has 13 tracks,
six alternating steps, a crouch, a leap of 1.597 world units, a short
hold, a 14-frame drop and a landing squash. It can lean, lift the arms
and slam. There are no elbows, fingers or facial expression controls.
Two builds matched byte for byte. After grounding, the maximum position
difference from the original was below 0.00000003. Indices, normals,
UVs and all three source maps matched exactly. The mouth has slightly
square, uneven ends up close. Kept the source finish and shape.

In `src/world63/hoppers.js`, derive travel from the planted ankle and
turn in midair before dropping straight down. The cube patrols island 51
from (5.67, 6.12) to (5.98, 7.12), just above the plaza stairs beside
the red spring. Height .64. No damage, chase, new sound or player
collision. All four NPC types remain available together for selection.

Added a development review in `src/world63/play.js` and
`src/world63/hop-review.js` and documented it in `docs/npc-recipe.md`.
The owner approved `open 'http://localhost:5173/world-63.html?review=cube'`.
The page writes captures and loops a fixed view. Local frames in
`shots/` include gameplay `b-1798349429469-1feb1380.jpg`, the six steps
`b-1798349429486-865a6428.jpg`, the fixed-height jump
`b-1798349429506-319961f2.jpg` and the close poses
`b-1798349429523-71c10721.jpg`. No generated artwork or sounds, no
command refusals, sandbox or firewall denials.

The default full scene went from 1,188,839 triangles and 130 calls to
1,209,829 and 131. The cube adds 20,990 triangles and one draw. Added
coverage in `tests/hoppers.test.js` for both directions at 30, 60 and
120 fps, including sole contact, alternating roll, route clearance,
jump height, heading and landing. All 41 tests, controller, obstacle,
shortcut, lint and whitespace checks passed.

## December 27 — Darker frown, higher jump and landing thump

Replaced Grumpy Cube's grey recessed mouth and square ends with a
slightly raised, dark tapered arc. The local repair in
`characters/grumpy_cube.py` samples intact blue fabric, matches normals
at the boundary and weights the new surface and frown to Face.
`characters/hoppers.py` exports vertex colours into the existing
material. Rebuilt `assets/character/grumpy_cube.glb` twice with identical
bytes. All three source maps are unchanged. The arc is fixed to the face
and has no independent expression control.

Raised the root lift from 1.597 to 1.996 world units, exactly 25% higher.
The other 12 tracks are byte-identical. The drop still takes 14 frames.
Updated culling bounds and added the contact trigger in
`src/world63/hoppers.js`. The 290 ms Web Audio slam combines a low thud,
a short knock and a turf rustle in `src/world63/effects.js`. Gain starts
at .21 in `src/world63/tuning.js` and falls to zero at eight units.
Play uses the existing mute and hidden-page gate. The optional isolated
preview in `src/world63/hop-review.js` has its own sound button and
reframed cameras. The untracked code-rendered audition is
`assets/audio/sfx/preview-grumpy-cube-slam.wav`. No generated artwork,
external audio or new runtime media besides the updated model.

Updated `tests/hoppers.test.js` and `docs/npc-recipe.md`. All 43 tests,
changed-file lint and whitespace checks passed. Checked one sound per
contact at 15, 30, 60 and 120 fps and finite samples with silent endpoints
at 44.1, 48 and 96 kHz. Audio timing was tested with a fake listener.
The default scene remains at 1,209,829 triangles and 131 calls, including
20,990 triangles and one call for the cube. Final local game frames include
`shots/b-1798349779565-fc8e8e5d.jpg` (face),
`shots/b-1798349779615-3fd81433.jpg` (jump) and
`shots/b-1798349779631-ca395bce.jpg` (close poses).
The owner approved `open 'http://localhost:5173/world-63.html?review=cube'`
twice. No command refusals, sandbox or firewall denials.

## December 27 — Quiet wobble for Grumpy Cube

Added two short Web Audio pitch bends with filtered noise in
`src/world63/effects.js`. Each 178 ms squeak starts a quarter of the way
into a step and swells toward the lean. The bends alternate direction.
`src/world63/hoppers.js` uses the clip's beat and step count, leaving
the crouch, flight, slam and settling poses clear. No animation changes.
The gain in `src/world63/tuning.js` is .036 near the cube and falls to
zero at 4.5 units. The slam stays at .21 with an eight-unit range.
The wobble clips measured 12–13 dB below the slam by RMS at 48 kHz.

The opt-in button in `src/world63/hop-review.js` now auditions both
sounds at their near-field balance. The untracked local audition
`assets/audio/sfx/preview-grumpy-cube-wobble.wav` uses one complete
leg driven by the game at 120 Hz, with a common gain for preview.
No external audio, generated artwork or new runtime files.

All 45 tests passed. `tests/hoppers.test.js` checks four legs at 10,
15, 30, 60 and 120 fps and the two buffers at 44.1, 48 and 96 kHz.
Verified alternating cues, distance falloff, relative gain, finite
samples and silent ends. Changed-file lint and whitespace checks passed.
Verified sound data and timing in code. Speaker output was not measured.
The scene remains at 1,209,829 triangles and 131 calls with the default
Dumpling. No manual approvals, refusals, sandbox or firewall denials.

## December 27 — Dumpling rolls, Tiny dives and physical contact

Added a second Dumpling near the first spring and kept the flag terrace
one. Both arm variants spot Rusty, aim once and roll at 4.8 units/s
nominal speed (up from 3.2). They stop before an outside rim or obstacle,
rock back on contact, then hop home. A blocked return hop waits for
Rusty to clear the path. The two placements share geometry and textures.
At spawn an uninterrupted charge makes two turns in about .93 s.

All three Tinys have 5.85 units of sight range (up from 3.9). They brake
before the dive, jump .36 units forward, then skid .28 on a full attack.
Short approaches scale down. The slide lasts 28/60 s, twice the first
version. Added a matching code-synthesized grass brush in Web Audio.
The untracked, louder audition is `assets/audio/sfx/preview-tiny-slide.wav`.
No other new sound, generated images or external services in this pass.

The 120 Hz loop resolves NPC bodies against Rusty. No damage, score or
new combat rules. Tiny nudges about .33 world units and Dumpling pushes
about .96 on clear ground. Cube hits once under its descending footprint.
Increased its nominal shove from 1.55 to 2.325 after playtesting. A centered
slam sends Rusty diagonally into open grass. Offset impacts push outward.
Ledges, steps and walls can shorten a grounded push. These are approximate
shapes and scripted motion. No NPC-to-NPC physics, tail collisions or
standing on NPCs. Puffball has body contact only. A jump test caught
Dumpling carrying Rusty back after a successful dodge. Waiting before a
blocked return hop fixed it.

Changed `characters/{hoppers,tiny}.py`, both `angry_dumpling` and both
`tiny_troublemaker` GLBs under `assets/character/`, and the World 63
`chase`, `patrol`, `hoppers`, `dumpling-roll`, `npc-contacts`, `effects`,
`play`, `hop-review` and `tuning` modules. Updated the NPC recipe and the
hopper, Troublemaker and NPC contact tests. Repeated Blender builds gave
identical hashes. The earlier animation clips and every existing binary
buffer view in all four models matched the previous commit.

The default full scene moves from 1,209,829 triangles and 131 calls to
1,228,900 and 132 by adding 19,071 triangles and one draw. Measured the
short-arm pair at 1,228,158 triangles and 132 calls. Puffball's coat is
unchanged at 55,910 triangles and one draw. In-game captures in `shots/`
include `b-1798350767436-f3225ce1.jpg` (roll), `b-1798350767454-1150706f.jpg`
(dive), `b-1798351355297-85c8aef4.jpg` (two bumps) and
`b-1798351355465-4ba237bd.jpg` (stronger slam). Verified contact timing,
misses, safe stops, recovery, finite slide audio and relative pushback.
Audio tested with fakes and a local audition, without measuring speakers.

The owner approved these commands for game captures and the return to play
three and four times respectively.

- `open 'http://localhost:5173/world-63.html?review=roll&dumpling=short'`
- `open 'http://localhost:5173/world-63.html?review=contacts&dumpling=short'`

No command refusals, firewall blocks or sandbox denials in this pass.

Final checks passed all 55 tests, changed-file lint, whitespace checks,
controller, obstacles and shortcuts. The route reached the fort, collected
all 25 coins and walked the four bridges both ways.

## December 27 — Puffball spin, zoom and impact experiment

At the foot of the fort stairs, Puffball locks onto Rusty's position
within 6.5 units in any direction, with a height check and fences blocking
sight. He winds up for .24 s, makes four forward turns in .8 s in the air
and rolls along the original bearing. Reuses the connected lawn and obstacle
checks, recoil and return hops. Detection can reach beyond connected grass,
so a distant player can provoke a run that stops short. Clear ground allows
a 1.744-unit shove, 75% of Cube's setting, with small differences for initial
body separation. No damage or area effect.

Updated `characters/hoppers.py` and `assets/character/puffball.glb` with
Roll and Spin. All existing buffer views and Hop match the previous asset.
Renamed `src/world63/dumpling-roll.js` to `roll-attack.js`. Updated
`hoppers.js`, `npc-contacts.js`, `tuning.js`, `effects.js`, `play.js` and
`hop-review.js` there, plus `tests/hoppers.test.js` and `docs/npc-recipe.md`.
The initial asset refresh exposed a missing bank list while loading.
Guarded the setup and verified the corrected preview. The review alternates
a hit and a sidestep. Its opt-in audio shares the live Web Audio zoom.
The owner heard the original landing cue and requested the same sound at
the start of the spin. Tests confirm that timing and no second cue on
landing. No new generated media files. Only the synthesized zoom was added.

Reviewed `shots/b-1798351640445-389b582e.jpg` (dodge) and
`shots/b-1798351788655-2add412c.jpg` (contact). 59 tests passed, including
spin, sight, attack direction, hit strength, repeated misses/hits and audio
timing. Changed-file lint, whitespace, controller, obstacles and shortcuts
passed. Geometry and batches unchanged at 1,228,158 triangles and 132 calls
with short arms or 1,228,900 and 132 with long arms. Coat is 55,910 and one
call. Owner approved `open 'http://localhost:5173/world-63.html?review=puff&dumpling=short'`
once. No command refusals, firewall blocks or sandbox denials.

## December 27 — continuous Puffball whirl

Replaced the one-shot zoom with a looping Web Audio effect in
`src/world63/effects.js`. Filtered air and a soft pulsing hum follow the
rig's angular speed and fade with listener distance. `roll-attack.js`
keeps one source through takeoff and touchdown, then releases it with a
12 ms fade at impact or a missed roll's stop. `play.js` silences it for
the map, `hop-review.js` shares the same effect in the audition, and
`tuning.js` sets the level. Updated the recipe and `tests/hoppers.test.js`.

The louder untracked audition `assets/audio/sfx/preview-puffball-whirl.wav`
uses the game buffer and timing from a hit, then a miss. No external
audio or generated images. Tested the state transitions and Web Audio
calls with fakes, including repeated hits and dodges, 30/60/120 fps and
44.1/48/96 kHz. The hit stopped at recoil and the miss at the end of the
roll. Speaker output was not measured. All 59 tests, changed-file lint
and whitespace checks passed. Geometry is unchanged at 1,228,158 triangles
with short arms and 1,228,900 with long arms, 132 calls each. No approvals,
command refusals, firewall blocks or sandbox denials during this change.

## December 27 — Puffball hop cue

Added a .19 s Web Audio puff with a rising pitch and filtered air in
`src/world63/effects.js`. Each hop varies slightly in pitch. The turn
uses 60% of the gain, and the sound fades to zero by six world units.
`hoppers.js` and `roll-attack.js` use the same takeoff key for patrol
and return hops. Dumpling still squishes on landing. The airborne spin
keeps its own whir. Updated `tuning.js`, the opt-in hop and whirl audition
in `hop-review.js`, and `tests/hoppers.test.js`.

The untracked code-rendered audition `assets/audio/sfx/preview-puffball-hop.wav`
plays three full hops and the quieter turn at game timing with a common
gain boost. No generated artwork or other audio files. All 61 tests,
changed-file lint and whitespace checks passed. Checked takeoff timing
at 15, 30, 60 and 120 fps and sound data at 44.1, 48 and 96 kHz. Used
fake listeners and the local audio audition, without measuring speakers.
Unchanged scene counts of 1,228,158 triangles for short arms or 1,228,900
for long arms, 132 draw calls each. No approval requests, command refusals,
firewall blocks or sandbox denials.

## December 27 — second Grumpy Cube on the plaza

Placed a second cube on island 51 across the red spring from the original,
near the wooden ramp. His route runs from (6.85, 2.65) to (5.85, 2.96)
in X/Z. Kept the existing route and reused the GLB, geometry and materials.
Separate skins and clocks start half a leg apart, alternating slams every
1.89 seconds. Both use the existing wobble, thump and contact behavior.
Patrol paths are clear of the spring, fences, steps and coins. NPCs still
do not collide with one another if Tiny chases through this area.

Updated `src/world63/hoppers.js`, `play.js`, `hop-review.js` and
`tests/hoppers.test.js`. All 62 tests passed, including four legs with
both cubes at 30, 60 and 120 fps. Changed-file lint and whitespace passed.
The owner approved `open 'http://localhost:5173/world-63.html?review=cubes&dumpling=short'`.
Reviewed `shots/b-1798352257203-2f95d411.jpg` for placement and
`shots/b-1798352257215-29fdb1db.jpg` and `shots/b-1798352257229-d80e8c42.jpg`
for the alternating jumps. Short-arm scene measured 1,249,148 triangles
and 133 calls, up 20,990 triangles and one call from 1,228,158 and 132.
Long-arm equivalent is 1,249,890 and 133. No new generated media,
command refusals, firewall blocks or sandbox denials.

## December 27 — Grumpy Cube landing dust

Added `src/world63/slam-dust.js`. Each cube has a single instanced batch
of 28 soft, warm dust puffs and 16 small grains. They spread to a diameter
of about two cube widths, lift off the ground and disappear within .52 s.
The clock in `src/world63/hoppers.js` uses the existing ground-contact key
even when muted or previewing a single pose. The visual effect does not
change collision, pushback, timing or sound. No new generated image or
audio assets. The sprites use a procedural shader.

Updated `src/world63/hop-review.js` and `tests/hoppers.test.js`. The owner
approved `open 'http://localhost:5173/world-63.html?review=cubes&dumpling=short'`.
Reviewed `shots/b-1798352409423-f73399d8.jpg` and
`shots/b-1798352409437-f251e42a.jpg` for both placements,
`shots/b-1798352409455-bab0b5cb.jpg` for the timing and
`shots/b-1798352409467-f11832c0.jpg` for the ring diameter. The effect
stays low and leaves the frown readable. The full short-arm scene remains
at 1,249,148 triangles and 133 calls when idle. The two staggered bursts
do not overlap. Either adds 88 triangles and one call while visible
(measured plaza view 776,675/76 to 776,763/77). Full-scene equivalent
with one burst is 1,249,236/134 short or 1,249,978/134 long.

All 63 tests, changed-file lint and whitespace checks passed. Verified
four landings on each cube at 30, 60 and 120 fps, including muted playback.
No command refusals, firewall blocks or sandbox denials.

## December 27 — wider slam dust

Increased the outer radius in `src/world63/slam-dust.js` by 50% to
1.5 cube widths. The ring is now about three widths across. Kept the
launch height and .52 s fade and increased the number of sprites to 66
to preserve coverage. Widened the close cameras in `src/world63/hop-review.js`.
The dust can reach the spring base. The physical impact is unchanged.

The owner approved `open 'http://localhost:5173/world-63.html?review=cubes&dumpling=short'`.
Checked both landings in `shots/b-1798352487351-f7117e93.jpg` and
`shots/b-1798352487366-7584ce33.jpg`, the fade in
`shots/b-1798352487388-92f934a0.jpg` and the diameter in
`shots/b-1798352487400-4f55b462.jpg`. Plaza view cost went from
776,675 triangles and 76 calls to 776,807 and 77 during the effect.
Idle full scene remains 1,249,148/133 short or 1,249,890/133 long,
plus 132 triangles and one call per visible ring. All 63 tests, changed-file
lint and whitespace passed. No generated image or sound assets, command
refusals, firewall blocks or sandbox denials.

## December 27 — Tiny's skid trail and the cube's impact circle

Tiny leaves a short, low trail from belly contact through the end of the
slide. The puffs stay behind him and fade before he stands. The first
pass was faint on sand. Increased reach, lifetime and contrast. The
trail is still subtle from the follow camera, especially behind Rusty's
tail. The side strip shows it clearly. All three patrols share the
effect code with the cube rings in `src/world63/dust.js`.

Both cubes use the dust ring's full radius of 1.5 cube widths for a
single outward shove at touchdown. Rusty's feet must be in the circle
and grounded on the same lawn. A direct hit during descent counts once.
Jumping clear or walking into fading dust is safe. Existing ledge and
spring protection still limits travel. No health or damage rules added.

The owner approved `open 'http://localhost:5173/world-63.html?review=roll&dumpling=short'`
three times and `open 'http://localhost:5173/world-63.html?review=contacts&dumpling=short'`
once. Compared the first trail in `shots/b-1798352600813-5aed2b49.jpg`
with `shots/b-1798352770807-ce61ccf1.jpg` and the follow view in
`shots/b-1798352770796-62bf88bf.jpg`. Checked the direct and nearby
hits in `shots/b-1798352861523-d5fdbf94.jpg` and
`shots/b-1798352861541-8ec43235.jpg`.

The follow view during the skid used 1,022,014 triangles and 87 calls.
Each active trail adds 48 triangles and one call. The cube comparison
ended at 776,809 triangles and 78 calls. Idle full scene stays within the
session budget at 1,249,148 triangles and 133 calls with
short arms or 1,249,890 and 133 with long arms. All 64 tests, changed-file
lint and whitespace checks passed. No generated image or sound assets,
command refusals, firewall blocks or sandbox denials for this work.

## December 27 — accelerating Puffball

Changed Puffball's ground roll in `src/world63/roll-attack.js` and
`tuning.js`. Doubled the trial ramp from 4.5–10.5 to 9–21 world units
per second. Very short rolls still take at least .145 s. The roll keeps
building speed until contact or the safe stop. The airborne spin keeps
its four turns and timing. Updated pitch in `effects.js` so the whir
continues to climb. Count initial separation toward the existing shove
in `npc-contacts.js` so faster collisions keep the same push.

The lawn ends before the old 6.5-unit cap. Increased the cap by 25% twice
and used a backward drift during the spin to create extra rolling room
without moving the patrol or letting Puffball cross a rim. This extends
the run, but the forward endpoint on this lawn is still terrain-limited.
At the preview target, unobstructed rolls from the four patrol positions
went from 4.14, 3.73, 3.33 and 2.02 to 4.51, 4.54, 4.62 and 3.16 units.
The last one makes the full 56% increase. A direct hit cuts it short.

Updated the recipe, `hop-review.js` and `tests/hoppers.test.js`.
The owner approved `open 'http://localhost:5173/world-63.html?review=puff&dumpling=short'`.
Checked `shots/b-1798353259666-e12b0be4.jpg` at 762,087 triangles and
64 calls. No geometry change. Full scene remains 1,249,148 triangles and
133 calls with short arms, 1,249,890 and 133 with long arms at idle.
Checked accelerating travel and rotation at 30, 60 and 120 fps, a hit
before crossing home, a late hit near the rim, dodges, sound and return.
All 66 tests, changed-file lint and whitespace checks passed. No generated
images or sounds. An initial inline test resolved a relative model path
incorrectly and found no file. Corrected it to the repository asset.
No approval refusals, firewall blocks or sandbox denials.

## December 27 — Puffball's lilac swirl

The owner chose to keep Tiny Troublemaker, Angry Dumpling, Grumpy Cube
and Puffball. Added two curls of lilac mist and small four-point glints
in `src/world63/puff-swirl.js`. The curls follow Puffball's airborne
rotation and turn into a trail as he accelerates. Both a hit and a miss
leave the last wisp in place for a .22 s fade. The trail is intentionally
short on early hits. No changes to collision, motion or audio.

Hooked the effect into `src/world63/hoppers.js`, updated the timing strip
in `src/world63/hop-review.js` and checked spin height, trail growth,
recoil and clearance on hits and misses in `tests/hoppers.test.js`.
The owner approved `open 'http://localhost:5173/world-63.html?review=puff&dumpling=short'`.
Reviewed `shots/b-1798353500319-cd9e70aa.jpg`. The final frame after
clearance uses 762,087 triangles and 64 calls. The active effect adds
96 triangles and one draw call. Idle full scene is unchanged at 1,249,148
triangles and 133 calls with short arms or 1,249,890 and 133 with long arms.
All 67 tests, changed-file lint and whitespace checks passed.
No generated images or sounds, refusals, sandbox denials or firewall blocks.

## December 27 — short-arm bounds and second starting-island Dumpling

Kept all four characters. Short-arm Dumpling is the only live version.
The old long-arm asset stays archived. Replaced the roll with three
progressively longer and quicker bounds in `characters/hoppers.py`
and `assets/character/angry_dumpling_sa.glb`. The first tall arcs felt
too vertical. The accepted peaks are .48, .70 and .93 body heights.
Verified the geometry, skin, maps and original Hop data match the prior
asset. The new clip changes only the attack.

Renamed the shared attack module to `src/world63/hopper-attack.js`.
Updated hoppers, patrol, play, tuning, NPC contacts, the review, the NPC
recipe and hopper tests. Sight reaches 4.65 units, up 50%. Each jump uses
23%, 32% or 45% of a safe straight line. A hit stops further jumps, keeps
the .95 push and finishes the landing squish. Puffball keeps the roll.
The new Dumpling patrols near the tree beyond the first red spring.
Only the nearer one reacts at spawn. The third remains on the flag terrace.
Shorter lanes limit forward travel. The starting island may still be
challenging for a first-time player.

The owner approved `open 'http://localhost:5173/world-63.html?review=dumpling'`
twice. Checked the flatter arcs in `shots/b-1798353859280-762f02cb.jpg`
and the pair in `shots/b-1798353959115-7aaafa23.jpg` (736,189 triangles,
49 calls). The full scene went from 1,249,148 triangles and 133 calls to
1,267,848 and 134. All 67 tests plus changed-file lint and whitespace
checks passed. Blender ran through the approved wrapper. No generated
image or sound assets, command refusals, sandbox or firewall denials.

Next session, discuss first-time player difficulty, hit points and a
clear objective at the fort that gives the narrator a completion event.
These are ideas for the next session. No health, goal or narrator changes
were made in this pass.

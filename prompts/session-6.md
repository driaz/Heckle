# Session 6: Tiny Troublemakers on patrol, and music

Read `AGENTS.md` first. Section 1 always wins. This prompt overrides
Section 2 defaults only where it says so.

## Goal

World 63 gets its first NPCs and its first sound:

- Three Tiny Troublemakers walking back and forth on the islands, with
  a walk animation, turning around at each end.
- "Sly-Sneaky-March" playing as looping background music.

Work on the world's own page (`world-63.html`). The narrator does not
load there. Leave it off and untouched.

Daniel is at the box and will play the result on a gamepad. Budget:
90 minutes of your own work, then one round of his notes.

## Start

1. `git fetch origin`, `git checkout main`, `git pull origin main`.
2. `git checkout -b codex/npc-63`.
3. Find the inputs and list what you found before building anything:
   - **Model:** the Tiny Troublemaker GLB in `ref/meshy/` (expected
     name `tiny_troublemaker.glb`). It was rigged in Meshy and should
     carry a walk clip and a run clip, in one file or several.
   - **Art:** his concept art or turnaround sheet in `ref/`, if it is
     there. Use it for scale and character only.
   - **Music:** the track named Sly-Sneaky-March in `ref/audio/` (WAV).

If a file has a different name, use the one that is there and say so.
If the model is missing, stop. If only the track is missing, do steps
1 and 2, skip step 3, and say so.

## Step 1: game-ready model (cap: one build, one repair pass)

1. Inspect the Meshy file and report: triangles, bones, materials,
   texture sizes, clip names and lengths, scale, which way he faces,
   and whether the walk clip moves the root or plays in place.
2. Build the game file by script through `tools/blender.sh`, the same
   way `rusty.glb` was built. Output:
   `assets/character/tiny_troublemaker.glb`. The files in `ref/meshy/`
   are originals. Do not change them.
3. The walk clip must play in place and loop with no hitch at the
   seam. Remove root travel if it has any.
4. Repair the rig or weights only where a fault shows at the game
   camera's distance while he walks. Rusty's Meshy rig needed work on
   the tail and eyes, so look at this one's extremities and face
   first. One repair pass. Report anything you leave.
5. Keep the run clip in the file. It is not used this session. Add no
   new clips.
6. Keep the mesh as Meshy made it (about 20,000 triangles). Do not
   decimate or remesh it. Report the triangle count of the game
   file. Textures 1024 px or smaller; downscale in the build script
   if needed.
7. Track `assets/character/tiny_troublemaker.glb` in git. This is the
   same exception to the untracked-assets default that `rusty.glb`
   has.

## Step 2: place them and make them patrol

**Placement**

- Three Troublemakers. Two if there is no good third spot. Say why.
- Each on a different island along the main route. The first must be
  in view within the first ten seconds of play from the spawn.
- Size: about knee-high to Rusty, unless his art in `ref/` shows a
  different size next to Rusty. One scale value, in `tuning.js`.
- Move nothing in the world to make room. No islands, trees or coins
  change position.

**Patrol**

- Each walks a straight line between two points on walkable ground,
  long enough that one leg takes four to six seconds.
- Keep the whole path clear of tree trunks and coins, and at least
  one Rusty-width from any edge. He never walks off an island.
- He follows the ground height along the path. No floating, no
  sinking.
- At each end he stops, turns around on the spot over roughly 0.4
  seconds, and walks back. He always faces the way he is moving. No
  snap turns and no walking backwards.
- Match ground speed to the walk clip so the feet do not slide.
- Put them out of step: different start points along their paths and
  speeds within about ten percent of each other.

**Code**

- All three share one geometry and one material. One animation mixer
  each.
- Keep the patrol list in one place (position A, position B, start
  offset, speed), so a fourth is one more entry. Speed, turn time and
  scale go in `tuning.js`.
- They pause when the game pauses, the same as Rusty.

**Not this session**

- No contact. Rusty passes through them. No collider, shove or
  damage.
- They do not notice or react to Rusty. No idle, taunt or chase.

Report scene triangles and draw calls before and after. The world
must still feel like 60 fps on the box.

## Step 3: music

- Sly-Sneaky-March plays as background music in World 63 only. Not
  positional. It loops.
- Browsers block audio until the player does something. Start the
  music on the first input. Test whether a gamepad button alone
  unlocks audio in the box's browser. If it does not, show one small
  line at the start ("press any key or click to start") and remove it
  once audio is running. Report what you found.
- If the loop has an audible gap or click at the seam, cover it in
  code with a short fade. Do not edit the audio file.
- Volume is a value in `tuning.js`. Start at 0.35. `M` toggles mute.
- Do not convert the file and do not install anything. Do not commit
  a second copy of the WAV. Load it from `ref/audio/` if the dev
  server can serve it. Otherwise copy it at dev time into an
  untracked folder.
- No sound effects this session.

## Check with Daniel

When steps 1 to 3 work, start the dev server and tell Daniel it is
ready. Wait for his notes from play. One round of fixes, inside the
scope above. Anything outside it goes in the session note as a
suggestion.

## Evidence

- `shots/npc-patrol.jpg`: a wide shot with at least two Troublemakers
  and Rusty in frame, for scale.
- `shots/npc-walk-strip.jpg`: one Troublemaker side-on, eight frames
  across one walk cycle, then four frames of a turnaround.

No video files in the repo.

## Finish

As `AGENTS.md` says. In addition:

- Session note at `docs/sessions/session-6.md`: what the Meshy file
  contained, what you repaired and what you left, triangle and draw
  call counts before and after, the three patrol positions, what the
  audio test found, Daniel's notes and what changed because of them,
  and what you would do next.
- Commit, then `git push origin codex/npc-63`. Daniel opens the pull
  request. Never push to `main`.

## Not in scope

- The other minions, Grumple, the narrator and any LiveKit code.
- Swapping the main game's level to this world.
- Rusty: no animation, controller or tuning changes.
- New packages, and any change to `package.json` or the lockfile.
- Anything under `tools/`, `.github/` or `.codex/`.
- Anything outside the repo folder.

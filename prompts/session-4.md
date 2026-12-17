# Session 4 — Rusty on a controller in the world

Read AGENTS.md first, then the notes in `docs/sessions/` for how the world
and the character were built.

## Goal

Make the world playable. Rusty runs, jumps and falls through the Image C
world on the world's own page, from the start island to the fort, with a
third-person camera. The narrator must not load on this page.

The existing game page must still load and play as it does now. Do not
connect anything to the narrator.

## First

1. Build the fixed character with `./tools/blender.sh rusty` and commit
   `assets/character/rusty.glb` to the branch. This is an exception to the
   untracked-assets default: final runtime character files are small and
   belong in the repo.
2. Read the existing player controller and write down what you find: how it
   works, why it might feel slow or dead, and whether you will retune it or
   replace it. Then go ahead; do not wait for me.

## What to build

- **Movement that feels tight and fast.** Quick to start and stop, good
  control in the air, a jump whose height depends on how long the button is
  held, and forgiveness at ledges and on early presses. Keyboard and
  gamepad.
- **Animation.** Idle, walk, run and jump driven by movement, with smooth
  blends. Use the jump clip for falling if nothing better fits.
- **Camera.** Third-person follow, orbit with the mouse or right stick.
- **Colliders.** Simple shapes for every surface the player can stand on,
  kept separate from the render meshes.
- **Falling off.** Respawn on the last island the player stood on.
- **A complete route.** Every gap from the start island to the fort must be
  jumpable. Where one is not, you may nudge an island or add a small
  stepping platform. List every change you make to the layout.
- **Event hook.** Send death, respawn and reached-the-fort through one
  small local function that only logs for now, so the narrator can be
  attached to it later.

Put the movement and camera tuning values in one file with plain names, so
I can adjust them by hand.

## How to check your work

You cannot feel the controls, so measure them. Report: jump height, jump
distance at run speed, time to reach full speed, and time to stop. Check
every gap on the route against the jump distance and list the margin for
each.

Save and commit:
- `shots/controller-jump.jpg`: a contact sheet of one run-and-jump across a
  gap.
- `shots/controller-route.jpg`: a top-down view of the route with each gap
  marked.

I will judge the feel by playing it. Finish with the URL, the controls, and
what you would tune first.

## Limits

- Ask before adding any package.
- Keep the world within its caps: 2,000,000 scene triangles and 400 draw
  calls, replacing the AGENTS.md defaults for this session. Report both.
- Budget: 2 hours. Stop early if it is done.

## Finish

Branch: `codex/controller-63`, created from main. Commit and push before
stopping.

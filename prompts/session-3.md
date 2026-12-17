# Session 3 — main character, static model (Track A)

Read AGENTS.md first.

## Goal

Model the player character in Blender as a static, textured mesh, and
export it as a GLB. References:

- `ref/Main_Char.png`: the character's look, colour and personality.
- `ref/Main_Char_sheet.png`: the turnaround in a neutral A-pose. Match its
  proportions and pose.

No rig, no animation, no game integration. Leave the level, player and
narrator code untouched.

## How to work

Before building, write down how you read the character: proportions, the
main forms, which features are geometry and which are texture, and how you
will handle the fur at a game-ready poly count. Then build; do not wait for
me.

Build in the sheet's A-pose. Keep arms, legs, tail and ears as clearly
separate forms that do not fuse with the body, so the mesh can be rigged
later.

Judge your work from renders, not from the script. Render front,
three-quarter, side and back views from fixed orthographic cameras matching
the sheet, save them to `shots/`, and compare each with the sheet before
continuing.

Each Blender run needs my approval, so make each run count: build and
render all four views in one invocation.

Means are yours inside Blender. Do not use any image generation, for
textures or for reference.

## Limits

- 50,000 triangles for the whole character.
- Textures as in AGENTS.md (2048 px maximum).
- Budget: 90 minutes. Stop when it reads as the character or the budget is
  spent.

## Deliverables

- `assets/character/main_char.glb`, rebuildable from your script.
- A viewer page of its own that loads the GLB with orbit controls, lit like
  the world scene, with the character standing on the start island for
  scale. The narrator must not load.
- Two frames, committed: `shots/char-turnaround.jpg` (the four Blender
  views) and `shots/char-viewer.jpg` (the Three.js viewer).

Report the triangle count and texture sizes at the end.

## Finish

Branch: `codex/char-63`, created from `codex/world-63`. Commit and push
before stopping.

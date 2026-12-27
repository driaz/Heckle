# Session 9: Angry Dumpling and Puffball hop into World 63

Branch: `codex/npc-63`, from an up-to-date `main`. Fresh thread.

## Start

Run `git status`. If tracked files are modified, stop and tell me. Leave untracked files alone. Then run:

```
git checkout main
git pull origin main
git checkout -b codex/npc-63
```

Read `AGENTS.md`, then the code that builds, places and moves the Tiny Troublemakers.

Find the two source models in `ref/meshy/`: Angry Dumpling and Puffball, both GLB. Use the names you find there and tell me what they are. If either is missing, or there are several candidates and it is unclear which is meant, stop and ask.

## Goal

On `world-63.html`, one Angry Dumpling and one Puffball patrol the islands with a hop that suits a round, nearly legless body. Both are unrigged and unanimated today. You build the rigs and the hop in Blender.

This session proves the pipeline: rig, hop, patrol. Custom attack animations come next if it works, so the rigs have to be ready for them.

## Diagnose first

Before building, inspect both models and write a short note in the session doc:

- Triangle count, dimensions, origin, facing direction, materials and texture sizes.
- Mesh problems that affect rigging: loose parts, holes, fused limbs, bad normals.
- What can move on each body (arms, feet, face, anything on top) and what should stay rigid.
- The rig you plan for each, and why.

Then continue without waiting for me, unless a mesh is too broken to rig.

## Rig

- Meshy's auto-rig failed on both characters because they have too few humanoid joints. Do not force a humanoid skeleton. Build a small custom rig that fits each body.
- It needs a ground-level root, a body that can squash and stretch while roughly keeping its volume, and separate control of the arms, and of the feet if there are any.
- Keep the face readable. Eyes, brows and mouth must not smear or jiggle during the hop.
- Leave room for later attacks: the body should be able to lean, wind up and lunge, and the arms should swing without tearing the mesh.
- Use the same bone names and structure for both where their bodies allow it.
- Keep the Meshy shape, texture and triangle count, except for Puffball's fur (next section). Otherwise only fix the mesh where the rig needs it, and list what you changed.

Do Angry Dumpling first, all the way into the world. Then fix Puffball's fur and apply the same process to him.

## Puffball's fur

Fix Puffball's fur before you rig him. The target is his concept art, `ref/Puffball-Small-Arms-Front.png`. If it is not there, look for a similarly named Puffball image in `ref/`, and ask me if there is none.

What is wrong with the Meshy model (about 22,700 triangles):

- **Spikes instead of fur.** His fur came through as sparse, hard, triangular spikes, most obvious around the outline. He reads as a sea urchin. In the art he is a plush pom-pom: dense, soft, overlapping tufts with a feathery outline.
- **Shards.** Some spikes on the forehead and belly catch the light as separate dark or pale triangles.
- **Mismatched parts.** The arms and feet are smooth with fur only painted on, so they look like they belong to a different character. In the art they have short, soft fur, and the body fur is longer.

What is right, and must stay: the round body, the angry brows, eyes, frown, pink cheeks, lilac color, and the stubby arms and feet.

Smoothing the normals or adding triangles to the spikes will not solve this, because the spikes are the wrong shape. A likely route is to take the spikes off, leaving a clean round body, then add soft fur on top, starting from whatever made the Troublemakers' peach fur work. If you see a better route, take it and say why.

- Keep fur off the eyes, brows, mouth and cheeks, so the face stays as clear as it is in the art.
- The fur must follow the body through the squash and stretch, without gaps or popping.
- Compare with the art in the Three.js viewer at gameplay distance and close up. Save before and after frames in `shots/`.
- At most two rounds of changes after the first attempt. Then put the best version in the world, even if it is not perfect. I will judge him there.

## Hop

- One looping hop clip each: crouch, launch, air, land with a squash, settle.
- Give them different personalities. Angry Dumpling is heavy and grumpy: low, hard, stompy hops. Puffball is light and bouncy: higher and floatier, with a softer landing.
- Add a short idle if it comes cheaply. Skip it otherwise.
- Clips stay in place. Code moves the character through the world, and only while it is off the ground. No sliding during the crouch, landing or settle.
- The method is yours: Blender clips, code-driven motion or a mix. It must be reusable for every later NPC.

## In the world

- One of each. Pick flat, open spots Rusty passes on the normal route, away from the Troublemakers' patrols, coins, springs and landing spots.
- They hop back and forth, turn around at each end with a small hop, and pause briefly now and then.
- They stay on their island, clear of edges, trees and props. Feet meet the ground on landing, with no floating or sinking.
- Size: follow the concept art in `ref/` if it shows them next to Rusty. Otherwise make Angry Dumpling about waist-high to Rusty and Puffball a little smaller. Make size one easy value to change.
- Patrol only. No chasing, no attacks, no damage, no new sounds. Contact with Rusty is harmless, as it is with the Troublemakers.
- Reuse the Troublemakers' patrol code where it fits. If you pull out shared NPC code, the Troublemakers must behave exactly as they do now.

## Limits

- Do not touch Rusty, the world layout, music, the narrator or the old game.
- Never start a narrator session, never use `grumple=1`, and never open the root URL or `index.html`. Open only `/world-63.html`.
- No new packages and no outside services. Do all rigging and animation in Blender on this box.
- Leave the originals in `ref/meshy/` untouched. Build the game-ready GLBs by script into `assets/character/`.
- Exception to the untracked-assets default: commit the two finished GLBs, as with Rusty and Tiny.
- Keep the full scene under 2M triangles and 400 draw calls. Report the before and after counts, and what Puffball's fur costs on its own.
- Budget: 2 hours. Stop early if it is good.

## Check

- Judge both in the Three.js viewer, not in a Blender render.
- Save a frame strip of the full hop for each, from the side and from the front, in `shots/`. No video files in the repo.
- Watch each patrol through at least two full turnarounds at 30 and 60 fps. Look for foot sliding, mesh tearing, face distortion, fur gaps, clipping, and drifting toward an edge.
- Run the existing controller, obstacle, shortcut and Troublemaker checks. They must still pass.

## Finish

- Write `docs/npc-recipe.md`: the steps from an unrigged Meshy GLB to a patrolling NPC, including bone names, scripts, settings, and what failed. The next NPC should be able to follow it.
- Write the session note in `docs/sessions/`, in the same form as earlier ones. Include triangle and draw call counts, files changed, anything you are unsure about, and what each rig can and cannot do for an attack.
- Commit, push the branch with `git push origin codex/npc-63`, and stop. Do not merge.
- Tell me where in the world to find each character, so I can go and play it.

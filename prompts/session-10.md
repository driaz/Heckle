# Session 10: hearts, stomps and a star to reach

Read `AGENTS.md` first. Section 1 always wins. This prompt overrides
Section 2 defaults only where it says so.

## Goal

World 63 becomes a complete little game. Rusty has hearts and can lose
them, the four enemies can be beaten, every hit is clear on screen, and
a star behind the fort ends the run.

A run is short, about 30 to 90 seconds. Aim for quick, readable and
funny, not punishing.

The rules below are decided. How you build them, and how the effects
look, is yours. All numbers are starting points: put them in
`src/world63/tuning.js` with plain names.

Daniel is at the box and will play on a gamepad. Budget: 2 hours of
your own work, plus his two play checks.

## Start

1. `git fetch --prune origin`, `git checkout main`,
   `git pull origin main`.
2. Delete local branches already merged into `main` with
   `git branch -d`. If it refuses one, leave it and list it. Never use
   `-D`.
3. `git checkout -b codex/gameplay-63`.
4. Read the NPC guide from session 9 and the code that handles attacks,
   knockback, coins, falls and respawn. Then post a short list: every
   enemy in the world, how each attack detects a hit today, and what
   you will extend. Do not wait for a reply.

Extend the session 9 hit code. Do not build a second system beside it.

## 1. Rusty's hearts

- Five hearts. Every enemy attack that lands costs one.
- Only attacks hurt. Touching an enemy that is patrolling or recovering
  gives a small bump and costs nothing.
- One attack costs one heart at most. A cube's body and its dust ring
  are the same attack. The ring only hurts Rusty if he is on the ground.
- After a hit: the existing knockback, about 0.25 seconds without
  control, then about 1.5 seconds when nothing can hurt him.
- Falling off costs one heart, and he returns to the last island as he
  does now, with the same 1.5 seconds of safety. If a hit knocked him
  off, the fall is free. One mistake never costs two hearts.
- Every 10 coins restores one missing heart.
- At zero hearts the run starts over: a short defeat beat, a quick
  fade, and Rusty is back at the start in under 3 seconds. Hearts,
  coins, enemies, timer and star all reset.
- Reset in place. Never reload the page, because that would end a live
  narrator session.

## 2. Taking out enemies

Rusty's attack is the stomp: land on an enemy from above. It uses the
jump he already has.

| Enemy | Stomps | After a stomp that doesn't finish him |
| --- | --- | --- |
| Tiny Troublemaker | 1 | |
| Puffball | 1 | |
| Angry Dumpling | 2 | Squashes flat, pops back up angrier and faster |
| Grumpy Cube | 2 | Cracks or dents, and stays that way |

- A stomp cancels the attack in progress. The enemy then can't be
  stomped or attack for about 0.6 seconds.
- Rusty bounces off every stomp, higher if jump is held, and gets his
  double jump back. Chaining stomps should feel great.
- If a stomp and an attack land in the same frame, the stomp wins and
  Rusty loses nothing.
- Be generous. The stomp zone is a little wider than the enemy's top,
  with slight steering toward the enemy on the way down. While Rusty is
  in the air, a soft round shadow shows where he will land.
- Two-stomp enemies show two small pips above their heads after the
  first stomp. One-stomp enemies show nothing.
- Beaten enemies stay gone until the run restarts. A fall does not
  bring them back.
- The first enemies near the start should teach this. Rusty gets a few
  calm seconds at spawn before anything can attack him.

## 3. Hit detection

- Give Rusty one simple body shape, slightly smaller than he looks.
  Give each enemy a stomp zone and an attack shape. Do not test against
  render meshes.
- An attack shape is live only during the part of the animation that
  looks dangerous. Wind-up and recovery never hurt.
- Check the whole path moved between frames, so Puffball's charge and a
  fast fall can't skip through each other at low frame rates.
- Rusty can't be hit through a wall or from another island level.
- Add a development view, `?hitboxes=1`, that draws every shape and
  colours the live ones. Use it to line shapes up with animations.

## 4. Making hits clear

Someone watching with no sound should know at once who got hit.

**Rusty gets hit**

- A shader flash on Rusty: bright white, then a warm red rim that
  fades.
- A chunky cartoon burst at the contact point.
- A freeze of about 70 ms, then a small camera kick away from the hit.
- The lost heart cracks and pops, and the screen edge tints red
  briefly.
- While he is safe, a soft rim pulse on Rusty. No fast blinking, and no
  full-screen strobing.
- A short gamepad rumble if the browser supports it. Report whether it
  does on the box.

**Rusty lands a stomp**

- A flash on that enemy, a deep squash, a shorter freeze and a burst.
- On the final stomp he pops: a dissolve or puff in his own colours.
  Each enemy should go out in character.

**Watch for**

- Enemies share materials. The flash must light only the one that was
  hit, fur included.
- The freeze must not pause audio, the narrator or input reading. A
  jump pressed during it still counts.
- Prepare the shaders and pool the particles at load, so the first hit
  does not stutter.

## 5. Hearts and coins on screen

- Five hearts beside the coin counter, in one style that suits the
  world: chunky, rounded and readable from the couch.
- Losing, gaining and refilling hearts each get their own small
  animation. On the last heart, it beats and the screen edge pulses
  slowly.
- Never cover the narrator panel at the bottom right or its Stop
  button. Hide the hearts when the map is open.

## 6. The star

- A large golden star floats behind Grumple's fort. Touching it wins
  the run. It must not look like the star springs, so make it bigger,
  brighter, slowly turning, with a glow and drifting sparkles.
- A soft beam of light rises from it, high enough to show above the
  fort from the start island. That is how a new player knows where to
  go.
- Check there is solid ground behind the fort and a fair way to reach
  it. If not, add a small terrace or path in the world's style, with
  colliders. Move nothing else, and list what you added.
- The star can't be reached by skipping the fort. Check the springs and
  double jump for shortcuts.
- On touch: enemies stop, nothing can hurt Rusty, he celebrates, the
  camera swings around him, and the star bursts into light.
- Then a small results card: time, coins out of 25, enemies beaten and
  hearts left, with "Play again" on A / Cross, Enter or click. It
  resets in place, the same as a restart.
- Reaching the fort still works exactly as it does today.

## 7. Sound

- New effects: Rusty hurt, stomp, enemy beaten, heart restored, out of
  hearts, star collected. No voices, speech or music.
- Use Codex's built-in sound tool, as `AGENTS.md` allows. Post all the
  download links in one message with the exact filename for each.
  Daniel downloads them into `assets/audio/sfx/`.
- Do not wait for the files. The game must run normally without them.

## 8. Events for the narrator, later

Grumple gets his update in a separate session. Now, only send these
through the existing local event function, logging only: `hit` (which
enemy, hearts left), `enemy-beaten` (which enemy), `out-of-hearts`
(last cause) and `star` (time, coins, hearts left).

Do not edit `narrator.js`. Check that it ignores these new events and
still gets falls and reaching the fort as before. If it would forward
the new ones, stop and tell Daniel.

## Play checks with Daniel

1. **Rules first.** When hearts, stomps, falls and restart work with
   plain visuals, tell Daniel it is ready. He judges whether it is fair
   and fun. Adjust before adding polish.
2. **Everything.** When effects, hearts display, star and results card
   are in, he plays again. One round of fixes.

Give him the full URL each time.

## How to check your work

- Automated tests for: one heart per attack, no damage while safe,
  stomp beats attack, knocked off costs one heart, coins restore a
  heart, and a full reset after both losing and winning.
- Run the hit and stomp tests at 15, 30, 60 and 120 fps.
- All existing tests and checks still pass. Extend the route check to
  the star, and confirm all 25 coins can still be collected.
- Restart ten times in a row. Nothing should pile up: enemies,
  particles, sounds or listeners.
- Measure frame time, triangles and draw calls at the busiest moment
  (both cubes slamming, with a hit landing), not only when idle. It
  started at 1,267,848 triangles and 134 draw calls idle. Stay under
  2,000,000 and 400, and explain any rise above 40 draw calls. It must
  still feel like 60 fps on the box.

Save and commit:

- `shots/gameplay-hit.jpg`: eight frames of Rusty being hit.
- `shots/gameplay-stomp.jpg`: each of the four enemies being beaten.
- `shots/gameplay-hitboxes.jpg`: each attack at its live moment, with
  `?hitboxes=1` on.
- `shots/gameplay-star.jpg`: the beam seen from the start, the star up
  close, and the results card.

No video files in the repo.

## If there is time

Only after the second play check, and only if Daniel says yes: a tail
spin on Square / X and a keyboard key, as a second attack for enemies
beside Rusty. It counts as one stomp. Otherwise put your plan for it in
the session note.

## Not in scope

- The narrator, LiveKit code, `server/`, and the old game.
- Never open the dev server's root URL or `index.html`, and never use
  `grumple=1`. Both can lead to a paid session. Open only
  `/world-63.html` by its full path.
- New enemies, new attacks, or changes to Rusty's movement tuning.
- New packages, and any change to `package.json` or the lockfile.
- `.github/`, `.codex/`, `tools/dev.sh` and `tools/blender.sh`.
- Anything outside the repo folder.

## Finish

As `AGENTS.md` says. In addition:

- Session note at `docs/sessions/session-10.md`: the final rules and
  numbers, what changed from Daniel's notes, anything added behind the
  fort, the busiest-moment measurements, what felt unfair, and what you
  would tune first.
- Add a section to the NPC guide: how to give a new enemy stomps, an
  attack shape and an exit effect.
- Commit, then `git push origin codex/gameplay-63`. Never push to
  `main`.

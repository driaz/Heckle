# Session 5 — Controller feel and a double jump

Read AGENTS.md first, then the controller session's note in
`docs/sessions/`.

## Goal

Make Rusty much more fun to play on a real gamepad, and give him a double
jump with a quick flip. All of it happens on the world's own page
(`world-63.html`). The narrator must not load on this page.

The existing game page must still load and play as it does now. Do not
connect anything to the narrator, and do not change any narrator code.

## First

1. Start the page and give me the URL and the controls for keyboard and
   gamepad. The gamepad code in `src/world63/input.js` has never been
   tried on a physical gamepad, so add a small dev-only readout to the
   page: which gamepad is connected, its mapping, the stick values and the
   buttons being pressed. Fix anything that stops the gamepad from working
   at all. Do not tune anything else yet.
2. While I play, write down your own read: the current numbers (jump
   height, jump distance at run speed, time to reach full speed, time to
   stop) and where you expect the feel to fall short. Your session 4 note
   said you would tune air braking first, because the long drop past the
   flag makes it easy to overshoot the bridge island. Keep that as your
   starting guess.
3. Wait for my notes. I will play on a physical gamepad and tell you what
   feels wrong and when. My notes come first. Where they disagree with
   your read, follow mine and say so.

## How we tune

- I describe the problem in plain words. You choose the fix, make it, and
  tell me which values changed (name, old value, new value). Then I play
  again. We repeat until I say it feels right.
- Give me a way to change the values in `src/world63/tuning.js` while I
  play, without reloading, and a way to read out the values I settle on so
  you can save them to that file. Dev-only. Nothing new to install; what
  ships with three.js is fine.
- What I will judge: starting and stopping, turning, speed with the stick
  pushed part-way and all the way, control in the air, landing where I
  aim, the camera on the right stick, and whether the gamepad feels at
  least as good as the keyboard.
- After my first round of notes, build the double jump as well, so the
  later rounds are played with it in.

## What to build

- **A gamepad that works on real hardware.** Left stick moves, right stick
  orbits, A / Cross jumps, Y / Triangle opens the map. No drift when the
  sticks are at rest. It should work when the gamepad is connected after
  the page has loaded. If the browser reports a mapping other than
  `standard`, tell me what you see; do not guess the buttons.
- **Double jump.** One extra jump in the air, after a jump or after
  running off a ledge. It comes back on landing and on respawn. Same
  button as the jump, on keyboard and gamepad. It should give a clear
  second lift whether I press it on the way up, at the top, or while
  falling, and let me change direction.
- **Forgiveness still works.** A press just after leaving a ledge is still
  the first jump, not the double. An early press before landing still
  jumps on landing.
- **A quick flip.** One fast forward flip during the double jump, done in
  code on the model only. The collider and the camera do not rotate.
  Rusty is upright again before he lands, every time. No new animation
  clip and no Blender in this session.
- **Tuning in one place.** Double jump height, flip time and anything else
  you add go in `src/world63/tuning.js` with plain names.

## How to check your work

Re-run the route check with the final values. Report:

- The four numbers from session 4 again, plus double jump height and the
  distance of a jump plus double jump at run speed.
- Every gap on the route with two margins: single jump only, and with the
  double jump.
- The long drop past the flag onto the bridge island: whether it can now
  be landed reliably, and what changed.
- **Shortcuts.** Every place where the double jump lets the player skip
  part of the route or reach somewhere they could not before. For each:
  where it is, what it skips, and whether you would keep it or block it.
  Do not block any of them. I will decide.

The route must still be completable with single jumps only. If a tuning
change breaks that, tell me. Do not move an island or add a platform; the
layout does not change in this session.

Save and commit:
- `shots/feel-doublejump.jpg`: a contact sheet of one run, jump, double
  jump with the flip, and landing.
- `shots/feel-route.jpg`: a top-down view of the route with both margins
  on each gap and each shortcut drawn in.

I will judge the feel by playing it.

## Not in this session

- Other Rusty animation work: clip polish, blends that the double jump
  does not need, shoulder and hip deformation. That waits for the
  character session.
- The narrator, the game's main level, and the world's layout.

## Limits

- Ask before adding any package.
- The world's caps stay at 2,000,000 scene triangles and 400 draw calls,
  replacing the AGENTS.md defaults for this session. Nothing here should
  change either number; report both if anything does.
- Budget: 2 hours of your own working time. Time spent waiting for me does
  not count. Stop early if it is done.

## Finish

Branch: `codex/feel-63`, created from main. Commit and push before
stopping, with a session note in `docs/sessions/`.

Finish with the URL, the controls for keyboard and gamepad, a table of
every tuning value you changed (old and new), the route table, the
shortcut list, and what you would tune next.

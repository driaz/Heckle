# Heckle session 12, game build: tell Grumple about the gameplay

Read `AGENTS.md` first. Section 1 applies in full. The `codex/narrator-63` exception must allow passing gameplay events to the narrator and editing the World 63 guide text. If it doesn't, stop and tell me.

This follows the session 11 audit, which read commit `8b500b2`. The narrator worker is updated separately, in its own repo, to accept the events below. Do not open that repo.

## Goal

When Grumple is running, the game tells him about hits, stomps, tail spins, falls, losing, winning and new runs, in the exact shapes below. His level guide matches the game as it is now. With Grumple off, World 63 plays exactly as it does today.

## Limits

- No gameplay, tuning, visual, sound or HUD changes. The 1.65-second restart after a loss stays.
- Never start a narrator session, call the token endpoint, or load the old game page. Test with fakes. This session doesn't need the dev server or a browser.
- No new packages or installs. No web search.
- Leave the Start, Stop, mic, music and panel behavior alone.
- Leave the old game's guide and token handling exactly as they are.
- This repo is public: no secrets, hostnames, or room, agent or avatar IDs. Report any security finding in this thread only.

## Start

Run `git status`. If tracked files are modified, stop and tell me. Leave untracked files alone. Then run:

```
git fetch origin
git checkout main
git pull origin main
git checkout -b codex/narrator-63-gameplay
```

Read the session 11 note in `docs/sessions/` if it's there. If gameplay or narrator code changed since `8b500b2`, check the points below against it.

## Events to send

Reliable JSON on `heckle.event`, only to the agent, 512 bytes at most, as today. Send only these shapes. If one can't work, stop and tell me, because the worker is built to the same list.

```text
{"t":"run","run":2}
{"t":"fall","run":2,"at":"<area>","lost":1,"hearts":3,"n":2,"here":2}
{"t":"fall","run":2,"at":"<area>","lost":0,"hearts":3,"n":3,"here":1,"by":"puffball"}
{"t":"hit","run":2,"by":"puffball","hearts":2}
{"t":"stomp","run":2,"on":"grumpy cube","beaten":true}
{"t":"tail","run":2,"on":"angry dumpling","beaten":false}
{"t":"checkpoint","name":"fort"}
{"t":"out_of_hearts","run":2,"cause":"hit","by":"puffball","secs":41,"coins":12,"beaten":3}
{"t":"out_of_hearts","run":2,"cause":"fall","at":"<area>","secs":41,"coins":12,"beaten":3}
{"t":"star","run":2,"secs":62,"hearts":2,"coins":18,"beaten":4}
```

**Names**
- Map the code's enemy kinds to `tiny troublemaker`, `angry dumpling`, `grumpy cube` and `puffball`.
- Area names stay as they are and must match the guide.
- The fort's name changes from `the fort` to `fort`, because the worker adds its own "the".

**One moment, one message**
- `fall` replaces today's `death` message. Send it once the cost is known, not when Rusty drops out of the world. `lost` is 0 or 1, and `hearts` is what's left.
- Add `by` to a fall only when an enemy's hit knocked Rusty off and that hit already cost the heart. A protected fall for any other reason has `lost` 0 and no `by`.
- `n` counts falls this run. `here` counts falls from that same island this run.
- A hit or fall that takes the last heart sends only `out_of_hearts`, never a `hit` or `fall` as well. `cause` is `hit` or `fall`. Include `by` only for a hit and `at` only for a fall.
- Send `stomp` and `tail` for every strike that lands, whether or not it beats the enemy. If one tail sweep hits several enemies, send one message for the sweep, choosing a beaten enemy if there is one.
- In `star` and `out_of_hearts`, `secs` is run time in whole seconds, `coins` is coins collected, and `beaten` is enemies beaten this run.
- Send `star` as soon as the star is collected. Send `star` and `out_of_hearts` at most once per run.
- Coins, healing, doors, springs, jumps and respawns send nothing.
- Add no cooldown or filtering. The worker decides what gets a line.

**Runs**
- `run` counts runs in the current narrator session, starting at 1 when the owner clicks Start. Clicking Start partway through a run makes that run 1.
- On an automatic restart and on "Play again", add one and send the `run` message. Send none for run 1.
- On a new run, reset the fall counts and allow the fort message again. Today a second run's fort arrival is never sent, even after Stop and Start. Fix that.
- A restart must not stop, mute or interrupt Grumple. A line about losing may play over the new run.

**Safety**
- Before the agent joins, send nothing, and don't replay missed events later.
- A narrator error must never break or delay the game.

## Level guide

Rewrite the World 63 guide in `server/livekitToken.js`. Check every fact against the code. Facts only: no jokes, and no advice to the player. Stay under 3,500 characters.

- Keep the first paragraph, which says to speak to the player as "you" and never use the character's name.
- Remove "Contact does no damage".
- Add the rules: five hearts, what costs one, the brief protection after damage, how coins 10 and 20 restore one, and that running out ends the run and starts a new one.
- Add the player's two attacks.
- Add all four enemies: where they are, how each one attacks, and how many hits it takes to beat.
- Add the goal: reach the fort, then collect the star behind it. That star ends the run as a win. Say what the fort doors do.
- Call the bouncy stars "launch springs", so they aren't confused with the winning star.
- Replace gap measurements with plain words such as "small" or "wide".

## Tests

Use a fake room and clock. Cover:
- each message's exact contents and size, and that no `death` message is sent
- a plain fall, a protected fall, a hit that knocks Rusty off, a fatal hit, and a fatal fall
- a stomp and a tail spin that don't beat the enemy, ones that do, and one tail sweep that hits several
- the fort and star reached in the same tick, in that order
- three runs in a row: run numbers, reset counts, and the fort sent once in each
- Start clicked partway through a run, and Stop then Start
- no agent, a failed send, and the narrator switched off
- the old guide unchanged, every area name present in the new guide, and the new guide under its limit

Then run the full automated tests and the existing World 63 controller, obstacle and shortcut checks.

## Finish

Write a short session note, `docs/sessions/narrator-63-gameplay.md`: what changed by file, test results, and what only a live session can prove. Reread the diff for secrets and IDs. Stage files by path, commit, and run `git push -u origin codex/narrator-63-gameplay`. Confirm that `git log origin/codex/narrator-63-gameplay..HEAD` prints nothing.

Reply here with:
- the files changed and the test results
- the full guide text and its length, for my review
- anything that differs from the shapes above
- anything refused or skipped
- a pull request title and description I can paste

Budget: 90 minutes. Stop early if you're done.

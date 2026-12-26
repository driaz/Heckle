Heckle session 7: read-only report on bringing the narrator into World 63.

Read AGENTS.md first. Section 1 applies in full. This session changes no code. The only file you create is the report.

GOAL
Grumple, the talking-avatar narrator, will join World 63 on its own page (world-63.html). We are not swapping the old game's level. The owner will use your report to write a narrow AGENTS.md exception and then the build prompt. Build nothing now, even if the fix looks small.

LIMITS
- AGENTS.md says not to change narrator, LiveKit, token endpoint, speech or avatar code. Reading it inside this repo is allowed, and is the point of this session.
- Do not start the dev server, a preview server or a build. Do not open or load any page, including world-63.html. Loading the old game page can start a paid narrator session.
- Do not run npm, npx, Blender, or any test, capture or check script. Read them instead.
- Do not open Heckle-LiveKit-Test, either under ~/Projects or on GitHub. List what to check there.
- No web search. If an answer depends on vendor docs, list it as an open question.
- This repo is public. Name environment variables if needed, but never write values, tokens, hostnames, or room, agent or avatar IDs. If you find an exposed secret or security hole, tell me in this thread only, without repeating the secret.
- Nothing here should need approval outside the sandbox. If something does, skip it and note it in the report.

START
1. Run git status. If tracked files are modified, stop and tell me. Leave untracked files alone.
2. Run git fetch origin, git checkout main, git pull origin main. Record the commit hash.
3. Check by content, not only by branch history, whether main has:
   - session 6: three Tiny Troublemakers that patrol and chase, working star springs, music and sound effects
   - the revised AGENTS.md: Codex's built-in tool allowed for sound effects and ambience
4. If session 6 is not on main, find its branch on origin and read the World 63 files there with git show and git grep, without checking it out. Say so at the top of the report, with that commit hash.
5. Create the branch codex/narrator-63-report from main.

BACKGROUND TO VERIFY
These come from older notes. Correct them where the code disagrees.
- v2 is the LiveKit narrator (Grumple). v1 sits behind ?narrator=v1.
- The old game joins a room at page load, gets its token from a dev-server endpoint, sends JSON events over a data channel, and publishes the mic after the start click.
- Events sent today: deaths, stalls, checkpoints, finish.
- Sessions are capped at 5 minutes. The worker leaves at about 270 seconds and the game joins a new room. That hand-off is untested.
- The player cannot interrupt Grumple while he is speaking.
- In World 63, a gamepad button alone did not unlock browser audio. A key press or click did.
- The box had no microphone as of Dec 4.

REPORT
Write docs/sessions/narrator-63-report.md. It replaces the usual session note. Use these nine headings:

1. What was read. Commit, and whether session 6 and the revised AGENTS.md are on main.

2. How the narrator works today. Trace v2 from page load to Grumple speaking: files in order, start, reconnect, failure and shutdown. Cover v1 only where it shares code or runs at load. Note anything that runs on import or could start twice.

3. What World 63 can reuse. For each narrator part: reusable as is, reusable with changes, or tied to the old game's player, physics, level or UI. Our guess is that the two pages use different controllers and physics. Confirm or correct it.

4. Moments Grumple could react to. Cover falls, coins, springs, double jumps, and Tiny Troublemakers spotting, chasing or losing Rusty. For each: where it happens in code, whether a usable signal exists, how often it could fire, and whether it fits the current event format. Then list what is missing, such as checkpoints or a finish.

5. Clashes. Music and effects against his voice; music reaching the open mic; audio unlocking on a gamepad; screen space; keys; frame rate with live video. Do not estimate frame rate. Say what the build session should measure.

6. Staying off by default. List every path that could start a paid session, including page loads, hot reloads, reconnects, captures and check scripts. Say what off switch exists today. Propose how World 63 stays silent unless the owner turns the narrator on.

7. To check in Heckle-LiveKit-Test. Specific questions about the worker, such as accepted event types, old-level names in its prompt, and session limits. Say which ones block the build.

8. Smallest build that has Grumple reacting to live play. Your pick and the strongest alternative. For each:
   - files touched, marking those under the AGENTS.md narrator rule, and whether each is edited or only imported
   - any new dependency
   - any worker change, since that means a separate pull request and a redeploy
   - how to test it with no paid session, then the shortest paid test

9. Questions only the owner can answer. For each, give your suggested answer.

Mark every finding [confirmed], with file path and line, or [inferred], with what would confirm it. Aim for 2,000 words or fewer. Leave out code listings.

BUDGET
60 minutes. Stop earlier if the report is done. If time runs out, commit what you have and list what is unanswered.

FINISH
1. Reread the report for secrets and IDs.
2. Stage only docs/sessions/narrator-63-report.md, by path. Commit and push with git push -u origin codex/narrator-63-report.
3. Confirm git diff --name-only origin/main...HEAD prints only that file, and git log origin/codex/narrator-63-report..HEAD prints nothing.
4. Reply here with the commit you read, your pick from section 8 in two sentences, the owner questions, and anything that was refused or asked for approval.

# Session 8 · Grumple in World 63

December 26, 2026 · `codex/narrator-63`

## Changes

- `src/world63/play.js` loads the World 63 controls only when the Grumple parameter is present. The controller supplies its existing fall and fort events and the last island Rusty reached.
- `src/world63/narrator.js` adds the bottom-right panel, a development preview with an inline SVG portrait and a single-session LiveKit client. Only a trusted Start click imports the SDK and requests a room. View, capture, review, comparison and render-test modes are excluded. The baseline quality comparison is excluded too. Holding the map hides the panel without ending the session.
- The same module stops on request, hidden tab, page exit, hot disposal, loss of the agent, video or connection, or no playing video within 60 seconds. It releases media and shows the reason. There is no automatic renewal. The mic starts off. Each new capture requires a Mic click, including after refusal or loss of the device.
- Only falls and the first fort arrival go to the agent. Counts span the current game run, including play before Start. Falls are grouped by the last island for the repeat count and by eight named areas for the guide. Events without a connected agent are discarded.
- `src/world63/music.js` adds a smooth scale to the music gain. Playing remote speech lowers music to a quarter of its configured level. The attack and release time constants are 50 and 220 ms. Effects still use the game master. M still mutes game audio. Stop silences Grumple.
- `server/livekitToken.js` selects a fixed guide for World 63. An omitted level uses the original guide. Unknown, empty and repeated level parameters are rejected. The five gap widths come from the controller route. Token settings and the original game are unchanged.
- `tests/narrator-63.test.js` adds offline tests with a fake SDK, room, tracks, fetch, clock, page and controls. One test uses the actual controller through a fall and respawn.
- `docs/sessions/narrator-63.md` records the work and remaining live checks.

## Verification

All 25 narrator tests and four existing patrol tests passed with `node --test tests/*.test.js`. Coverage includes consent, exclusions, double clicks, cancellation at each connection stage, late video and mic work, timeout, agent departure, normal worker exit, page lifecycle, blocked playback, microphone refusal and device loss, music restoration, message fields and targeting, rapid falls, fort deduplication and fixed guide selection. Guide checks called the pure selector only.

The existing controller, obstacle and shortcut scripts all passed. Rusty reached the fort, collected all 25 coins in the pickup check and traversed all four bridges in both directions. ESLint passed on all five changed JavaScript files. A separate simulated Web Audio check confirmed the music ramps, effects routing and M mute state. Git whitespace checks passed.

## Game captures and cost

The game wrote two sets of four fresh JPEGs under `shots/`. The first map composite missed the image. The corrected capture used the decoded route image and player marker after checking that the panel was hidden in the actual page. I inspected all eight local frames. The temporary capture helper was removed. It rendered at fixed viewport sizes and composited the game HUD over the canvas. No OS screenshots were used.

| Warm spawn view | Frame size | Submitted triangles | Draw calls |
| --- | --- | ---: | ---: |
| Panel hidden | 1440 × 810 | 1,003,266 | 85 |
| Preview | 1440 × 810 | 1,003,266 | 85 |
| Small preview | 640 × 360 | 1,003,266 | 85 |
| Map open, panel hidden | 960 × 600 | 1,003,266 | 85 |

The panel and map use DOM overlays. The counts cover the underlying Three.js frame and exclude browser compositing and video decoding. The existing full scene was already above the default one-million triangle target. The previous NPC session recorded 1,091,192 unculled triangles and 127 cached calls, plus one call during sparkles. This session adds no scene geometry or WebGL draws.

## Owner test

1. Open `/world-63.html?grumple=1` on the dev server. Confirm only Start Grumple is offered, then click once. Check that video and voice arrive with the mic off. Use Enable sound if offered.
2. Fall twice from the same island, then reach the fort. Listen for relevant reactions. Verify that speech lowers only music, that M still works, and that the map hides and restores the panel.
3. Click Mic, allow access and speak. Check for a reply, switch Mic off and confirm the browser releases capture. Click Stop or hide the tab. Check that audio and video end, music recovers and Start returns without an automatic restart.
4. If testing natural expiry, allow a session to reach the worker's usual end around 270 seconds. Confirm the worker exits and no replacement room appears.

Only the owner can verify live dispatch, guide use, reactions, actual permission prompts and playback, perceived audio balance, video performance and worker shutdown. No live session, token endpoint call, old game page, production build or package change was used.

## Permissions and media

The owner approved `open '<dev origin>/world-63.html?grumple=preview&panel-shots'` twice. The local origin is omitted here. The launcher and branch Git operations were pre-approved. No command refusals, firewall blocks or sandbox denials. No generator was used for images or sound. The only new artwork is the code-drawn preview portrait. No new media files are required at runtime.

## Connection follow-up

The owner saw the same generic connection error after deploying the agent. The old label covered client loading, token service errors, room setup and a failed room join. It did not establish which step failed.

- `src/world63/narrator.js` now identifies the failed step on the panel. It checks browser WebRTC support before requesting a token and validates the response before attempting to join. The timeout distinguishes a missing agent, no video track and a track that never played. The panel and development logs use fixed descriptions and validated numeric status codes. Raw SDK errors and response text stay out of both.
- `tests/narrator-63.test.js` covers service errors, invalid responses, connection stages, disconnect before promise rejection and log redaction. The installed client can copy a numeric failure code without updating its descriptive name. An offline reproduction showed how this could mislabel an access denial as an unreachable server.
- All 27 narrator tests, four patrol tests, controller, obstacle and shortcut checks, changed-file ESLint and Git whitespace checks passed. No scene changes or new captures. The previous spawn measurement remains 1,003,266 triangles and 85 draw calls with or without the panel. No new images, sounds, approvals, refused commands, sandbox denials or firewall blocks.

## Live feedback and player address

The owner confirmed live video, voice, talk-back, fall and fort reactions, music ducking and recovery, and microphone release on Stop. Grumple repeatedly called the player by the character’s name.

The revised 1,898-character World 63 guide in `server/livekitToken.js` addresses the player as “you” and omits the character’s name. The game event payloads already omit it. A regression test in `tests/narrator-63.test.js` checks both the direct address and the absence of the name in the guide. All 32 offline tests, changed-file ESLint and Git whitespace checks passed.

The dev server stayed off. Grumple’s spoken wording still needs confirmation in a fresh owner session. No new captures or rendering changes. The prior spawn counts remain 1,003,266 triangles and 85 draw calls. No generated images or sounds, approval requests, refused commands, sandbox denials or firewall blocks during this edit.

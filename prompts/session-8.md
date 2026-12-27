Heckle session 8: bring Grumple into World 63.

START
Run git status. If tracked files are modified, stop and tell me. Leave untracked files alone. Then run:
git checkout main
git pull origin main
Read AGENTS.md. If it has no exception for branches starting with codex/narrator-63, stop and tell me. Read docs/sessions/narrator-63-report.md if present. Then run:
git checkout -b codex/narrator-63

GOAL
On world-63.html, the owner can start Grumple with one click, see and hear him, have him react to falls and to reaching the fort, and talk back to him. Everyone else gets World 63 exactly as it is today.

APPROACH
Use the installed livekit-client directly in a new src/world63/narrator.js. Do not reuse or edit the old shared client. No new packages. Leave the old game untouched.

STARTING AND STOPPING
- ?grumple=1 only shows a Start Grumple button. The session starts on a real click, and the LiveKit code is imported only after that click.
- Refuse to start in view, capture, review, comparison or render-test modes, even with ?grumple=1.
- One click means one room. No automatic retry, reconnect to a new room, or renewal. Never remember consent.
- Guard against double clicks. If Stop is pressed while connecting, no session may survive.
- Stop is always visible during a session. Also end the session on tab hidden, pagehide, hot reload, or when the agent leaves.
- Give up if no video arrives within 60 seconds.
- When a session ends for any reason, release the mic and all tracks, restore the music, say why in the panel, and show Start again. The worker ends sessions at about 270 seconds. Treat that as normal.

PANEL
- Bottom right, clear of the coin counter, tuning panel and hints. Hide it while the map is open, without ending the session.
- It shows Grumple's video, connection state, and the Start, Stop and Mic buttons.
- After a button click, return focus to the game so Space and Enter do not press it again.
- If the browser blocks his audio, show an Enable sound button.
- Add ?grumple=preview, development only: the panel with a placeholder picture and no LiveKit import or network use. Use it for captures.

TALK-BACK
- The mic starts off. Ask for mic access only when the owner clicks Mic during a live session.
- Request echo cancellation, noise suppression and automatic gain control.
- The button shows off, on or blocked. Blocked can be retried with another click.
- Mic off must stop capture, not just hide it.

SOUND
- Lower the music while Grumple is audible and restore it smoothly afterwards. Do not lower it just because the mic is on. Leave effects at normal volume.
- M keeps its current meaning. Stop silences Grumple.

EVENTS
Send reliable JSON on heckle.event, only to the agent, 512 bytes at most. Send only these fields:
{"t":"death","cause":"fall","at":"<area>","n":4,"here":3,"gap":2.1}
{"t":"checkpoint","name":"the fort"}
- n is total falls this run. here is falls from the same last island. Send gap only when under 5 seconds.
- Copy the fall position at once, because the game reuses that object. Count the fall once, not again on respawn.
- at is a short area name that matches the level guide. Group islands into a few named areas.
- Send the fort event once per run.
- Send nothing before the agent joins. Do not replay old falls later.
- No coin, spring, double-jump or Tiny events yet.

LEVEL GUIDE
Add a fixed World 63 guide in server/livekitToken.js, chosen by a level name from the page. Keep it under 3,500 characters. Describe the real route in order, using your area names: islands, gaps, star springs, coins, the three Tiny Troublemakers and the fort. Facts only. The worker already has Grumple's personality.

LOGGING
In development, log session state changes, event send times, when Grumple becomes audible, and mic on/off to the console. Never log tokens, URLs or IDs.

TESTS
With a fake room, tracks, fetch and clock, cover: no request before the click or in any excluded mode; double click; Stop while connecting; the video timeout; agent leaving; tab hidden; blocked audio; mic on, off and refused; music restored after every ending; event contents; rapid falls; fort sent once; the old guide unchanged; an unknown level rejected. Run the existing World 63 checks too.
Capture the preview panel at a normal and a small window size, and with the map open.

LIMITS
Never start a live session, call the token endpoint, or load the old game page. If something cannot be proven without a live session, list it for the owner test.

FINISH
Budget: 2 hours. Write docs/sessions/narrator-63.md: what changed by file, test results, triangle and draw-call counts with the panel hidden and in preview, what is unproven, and a short owner test. This repo is public, so no secrets, hostnames or IDs. Report any security hole in this thread only.
Commit, push with git push -u origin codex/narrator-63, and confirm git log origin/codex/narrator-63..HEAD prints nothing.
Reply here with the files changed, the full level guide text for my review, anything refused, and the owner test.

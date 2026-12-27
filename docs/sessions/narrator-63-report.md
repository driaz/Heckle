# Grumple in World 63

## 1. What was read

[confirmed] Reviewed `main` at `f41ce3ca3da8c332ab73f424f84f4d7ce13a62cc`. Both entries, client, server, gameplay, capture paths, checks and notes were read as source only. No page, server, build, test, worker repository or external documentation was opened or run (`prompts/session-7.md:8–15`).

Paths below use **W** for `src/world63/`, **S** for `src/systems/` and **LK** for `src/systems/LiveKitNarrator.js`.

[confirmed] Session 6 is on main. Three patrol routes instantiate three walkers with pursuit (W/tuning.js:43–56, W/patrol.js:50–54,124–128). Both star pads have moving collision and launch logic (W/landmarks.js:82–103,210, W/course.js:114, W/controller.js:86–106,132–137). Play wires music and effects (W/play.js:22,62–65,99–108, W/music.js:30–37,61, W/effects.js:189–197). The revised rule permits built-in short effects and ambience (AGENTS.md:10,24).

## 2. How the narrator works today

[confirmed] **Load.** `index.html:10` → `src/main.jsx:1–10` → `src/App.jsx:18–31,110–118`. Importing App initializes SFX and starts v2 before React renders. Query choice precedes `VITE_NARRATOR`. Only exact `v1` selects the legacy path (src/config/narrator.js:5–10). LK itself creates a store and registers hot disposal on import. Its guarded start subscribes once per module instance, then connects (LK:32–46,240–274).

[confirmed] **Join.** LK:20–21,50–65,86–96 posts to `/api/livekit-token`. Vite registers it for dev **and preview** (vite.config.js:5–11, server/livekitToken.js:12–48). Each grant names a fresh room, includes the old course guide and allows subscription, data and microphone publication. Ten minutes is the join window. The documented worker handles transcription, response, speech and avatar generation (README.md:97–116).

[confirmed] **Hear and see.** Subscribed audio attaches to the body. Any video marks the session live. The overlay attaches muted inline video and shows speaking and mic state (LK:66–81,161–166, src/components/NarratorOverlay.jsx:9–68). S/AudioManager.jsx:26–32,91–127 accepts click, pointer, key or gamepad connection once connecting ends or 12 seconds pass. `startGame` sets started (src/stores/gameStore.js:11–13). That transition or a later connection attempts audio and mic publication. Audio errors are swallowed. Mic failure marks blocked and allows retry (LK:88–92,143–159,245–251).

[confirmed] **React.** Old detectors feed the store and cooldown bus (src/components/FallDetector.jsx:18–32, src/stores/gameStore.js:82–129, S/events.js:25–34,56–79). LK:170–235,243 maps falls/hazards to death, idle to stall from 20 seconds then doubling, checkpoints to checkpoint and goal to finish. It sends reliable JSON on `heckle.event` only to the agent excluding its publishing proxy. Before start or without a room or matching agent, events drop. Send failure only logs.

[confirmed] **End and retry.** Any participant departure, disconnect, connection failure or 25 seconds without video ends the attempt. Generation checks reject stale callbacks. Teardown detaches tracks, disconnects and clears speech. Non-OK token responses exhaust retries immediately. Otherwise two consecutive pre-video failures stop attempts. Video resets failures (LK:20–26,50–125).

[confirmed] Resting checks run after three seconds, every five seconds and at game start. The interval can beat the delay. A failed attempt bypasses play checks. Otherwise renewal requires started, visible, unfinished and no idle event for 45 seconds. Activity is inferred from idle reports. Only `pagehide` and hot disposal automatically call stop. Hiding a tab alone does not end a live room (LK:123–141,215–222,241–272).

[inferred] Simulate Start during connection. Both the store transition and connection completion can call mic setup (LK:86–91,245–250). Also test video arriving before connect resolves, since the timeout is armed afterward (LK:66–71,86–92).

[confirmed] **v1.** Lazy mounting constructs browser clients, wires shared speech and starts the director. TTS connects on speech. Director start guards duplicate subscriptions, but its anonymous speech-end listener survives stop and can accumulate on remount (S/V1Narrator.jsx:1–37, S/NarratorLLM.js:1–11, S/GameDirectorManager.jsx:4–8, S/GameDirector.js:155–190, S/NarratorPipeline.js:61–64,103–106, S/NarratorTTS.js:133–137).

## 3. What World 63 can reuse

| Status | Part and boundary |
|---|---|
| [confirmed] As is | Installed client and server SDKs, speech notifications, bus API and existing death format (package.json:20,35, S/narratorSpeech.js:3–17, S/events.js:43–83, LK:192–214). |
| [confirmed] With changes | Room handling and sending depend on old started/goal state. Overlay assumes React, mic and that store. Token metadata always describes the old level (LK:88–90,131–148,170–176, src/components/NarratorOverlay.jsx:1–21,55–61, server/livekitToken.js:26–31). |
| [confirmed] Old game only | React Fiber, Ecctrl and Rapier at 60 Hz, Z-based areas, star totals, idle detector and HTML music overlay (src/App.jsx:65–103, src/config/level.js:124–143, src/stores/gameStore.js:244–259, S/IdleDetector.jsx:16–50, S/AudioManager.jsx:34–50). World 63 runs plain Three.js, custom surface collision and 120 Hz steps (W/main.js:1–17, W/controller.js:1–18,55–71, W/play.js:79–111). |

## 4. Moments Grumple could react to

[confirmed] The client attempts to send only the four types in LK:170–185,209–235. Local bus names alone do not add support (S/events.js:1–11).

| Moment | Signal, frequency and fit |
|---|---|
| [confirmed] Fall | W/controller.js:7–12,139–147 emits death once, then respawn on the same mutable position. Supply the optional callback at W/play.js:17. Snapshot immediately, count deaths and map only death to fall cause. The old bus filters falls within three seconds (S/events.js:25–29). |
| [confirmed] Coin | W/coins.js:34–60 removes each pickup once. Several can fire per tick. Callback and totals exist (W/play.js:62–65,99–102). No coin payload. |
| [confirmed] Spring | W/controller.js:85–101,126–137 calls onSpring once at release on tick 16, repeatable on landing. No spring payload. |
| [confirmed] Double jump | W/controller.js:108–128 calls onJump with true once per airborne stretch. Normal jumps pass false. No jump payload. |
| [confirmed] Tiny spots Rusty | One alert callback per encounter per walker. After returning home, a two-second cooldown and movement beyond one unit gate another alert (W/chase.js:52–68,83–92). No alert payload. |
| [confirmed] Chase and loss | Compare each walker's state across updates (W/patrol.js:82,124–128). Chase begins after 0.28 seconds. Return follows 0.85 seconds of lost progress or over seven seconds elapsed, so return alone cannot prove escape. Each transition occurs once per encounter. Neither fits (W/tuning.js:50, W/chase.js:71–97). |

[confirmed] **Progress exists.** Island changes update respawn silently. First entry to islands 59–61 emits `reached-the-fort` once and play continues (W/controller.js:25–52,152–158, tools/check-controller.js:151–157). Missing are named checkpoint events, idle timing, death totals, session duration and a finish schema for coins instead of stars (W/play.js:62–112, LK:215–233).

## 5. Clashes

[confirmed] World music feeds a separate gain before sharing master with effects. M and hidden-tab muting affect that master. Remote voice bypasses it. Only the old music ducks on speech (W/music.js:30–44,67–84, LK:66–74, S/AudioManager.jsx:49–89). A pad alone failed to unlock audio in a prior playtest. Click or key worked (docs/sessions/session-6.md:30–44).

[inferred] Test a fresh click for both audio paths and offer a second Enable sound click if remote playback stays blocked. Lower music during speech, preserve warning sounds and verify restoration, mute and hidden-tab behavior. Keep the mic closed. If added later, compare speaker bleed against headphones and check false responses. Only the brief reports no microphone on December 4. Confirm current hardware with the owner (prompts/session-7.md:34).

[confirmed] Top right holds coins and tuning, top left holds pad diagnostics. The old avatar occupies top right. Tab/Y pauses play for the map, Space/A jumps and focused buttons bypass key handling (world-63.html:14–41, W/tune-panel.js:4–8, W/pad-readout.js:19–26, src/components/NarratorOverlay.jsx:24–33, W/input.js:15–20,61–66, W/play.js:82–91).

[inferred] Try a bottom-right inset, blur activated controls and hide it on map. Verify small windows and hints. Compare the same warmed route, resolution and quality with narration off and live video speaking. Record median and p95 frame times, long frames, video drops, input delay and audio breakup. Follow W/compare.js:64–96 timing practice in normal play only.

## 6. Staying off by default

[confirmed] The old entry has **no off value**. Even `?narrator=off` selects v2. Every fresh tab, reload or capture through that entry can join. v1 can incur calls from gameplay or speech (src/config/narrator.js:5–10, src/App.jsx:26–31, S/GameDirector.js:155–167, S/NarratorPipeline.js:142–168). Hot replacement can recreate the singleton. Retry and renewal can each request another room (LK:131–141,240–272).

[confirmed] World 63 has no narrator import. View/capture bypass play. Development review, NPC review and comparison enter play first. NPC review and comparison reload the bare path (world-63.html:55, W/main.js:12–39, W/play.js:13–45, W/npc-review.js:99–102). Character captures and Node checks share lower modules (src/character/viewer.js:1–27,102–105, tools/check-controller.js:1–9, tools/check-obstacles.js:1–8, tools/check-shortcuts.js:1–8, tests/troublemakers.test.js:1–7).

[inferred] Require normal visible development play, explicit `?grumple=1` and a fresh Start Grumple click. Reject view, capture, review and render-test parameters even alongside opt-in. Import only after the click. Lock pending starts, recheck consent after awaits, cancel on Stop, hidden, pagehide or hot disposal. Never persist consent, retry or renew automatically. Verify zero requests for all excluded paths.

## 7. To check in Heckle-LiveKit-Test

* [inferred] **Blocks live integration.** Inspect dispatch, parser and prompt. Does the deployed worker join without a mic, accept targeted death JSON with optional area, consume the supplied guide and avoid hard-coded old obstacles or stars? Does client departure end billing promptly? Confirm with worker fixtures, logs and deployment records.
* [inferred] **Blocks richer reactions only.** Check accepted types, required fields, merge/drop rules, cooldowns, coin totals and whether loss differs from timeout. Verify with parser tests.
* [inferred] **Blocks renewal or conversation only.** README.md:119–125 documents under five minutes and ignored interruptions. Verify current vendor limits, the reported 270-second exit, disconnect ordering, interruption policy and prior hand-off tests against worker code, logs and vendor documentation. The client proves none of these timings (LK:11–26,82–92).

## 8. Smallest build that has Grumple reacting to live play

[inferred] **Pick a single World 63 session reacting to falls.** Use the existing SDK directly in a small module. This duplicates some room handling but keeps the old lifecycle untouched. Send the existing death fields (LK:192–205) with fall cause, total count, repeat count by last island and optional rapid gap. Drop stale falls during warmup. Confirm with one spoken reaction and clean shutdown.

[inferred] **Strongest alternative.** Parameterize LK for World 63, sharing subscription, targeting, cleanup and death formatting. Inject start state, guide selection, mic-off and no-renewal policy. This reduces duplication but risks changing old behavior. Require offline regression tests for both modes.

[inferred] **Exception scope for either** under AGENTS.md:44–54. Include the narrator-specific edits in W/play.js (gate and callback) and W/music.js (ducking). Edit protected `server/livekitToken.js` solely to select a fixed World 63 guide while preserving the old default. Add protected W/narrator.js for controls, video, voice and teardown, plus `tests/narrator-63.test.js` for fakes. Import W/controller.js unchanged. For the pick, import the existing `livekit-client` package directly. For the alternative, also edit protected LK and import its store, leaving its imports S/events.js and protected S/narratorSpeech.js unchanged. No new package. Neither needs worker changes if section 7 passes. Otherwise a worker fix requires a separate PR and redeploy.

[inferred] **Verify both.** Offline, inject fake fetch, room, tracks and clock. Check guide selection, rapid falls, blocked audio, double click, late connection, timeout, cleanup, zero mic calls and zero reconnects. Assert excluded modes make zero requests. For the alternative also verify unchanged legacy start and renewal. Then owner alone starts once, waits for video and agent, falls once, confirms one relevant audible line, stops and checks worker exit. No paid renewal test.

## 9. Questions only the owner can answer

* [inferred] **What may one click authorize?** Suggest one room, no mic or renewal, and Stop always visible.
* [inferred] **Which reactions matter first, and does the fort end narration?** Suggest falls first, then Tiny alerts and first fort arrival. Treat the fort as a milestone while play continues.
* [inferred] **Which exception is acceptable?** Suggest the isolated client and fixed guide selector. Keep the shared client and old page untouched. Reserve paid testing for the owner.

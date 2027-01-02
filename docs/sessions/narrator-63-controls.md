# World 63 Grumple controls

January 1, 2027 · `codex/narrator-63-controls` from `codex/UI-tweak` at `908e345`.
This branch includes the corner layout and smaller hearts and coins.

The mic is a labeled switch with a gray track and left knob when off and
a green track and right knob when on. It dims while unavailable and shows
blocked or pending feedback. Reduced motion disables the slide. The X in
the header has an accessible End session label and a tooltip on hover or
keyboard focus. Shift+Tab reaches the controls from play. Tab alone still
opens the map. The existing live actions, consent checks, media handling
and session cleanup are unchanged.

The development preview simulates the switch and can close and restart
locally. A temporary preview check clicked the switch both ways, focused
the X, closed the panel and restarted with the mic off. I inspected
`shots/b-1798864154756-355d982a.jpg`, a game-written comparison of the four
states with the focus style forced for the tooltip illustration. The first
open produced no saved frame. The revised check succeeded on reopening.
The capture helper was removed. All 130 Node tests, changed-file ESLint
and Git whitespace checks passed. Actual live mic, hover and touch input
remain owner checks. No live session, token request or mic capture ran.

The DOM controls add zero triangles and zero WebGL draw calls. The panel
comparison excludes the scene. The previous 1440 × 810 spawn capture
reported 1,347,660 triangles and 145 calls, above the triangle target.

The owner approved `open 'http://localhost:5174/world-63.html?grumple=preview&control-shots'`
twice. The existing dev server was left running. Branch Git operations
were pre-approved. No generated image or sound assets, new dependencies,
command refusals, sandbox denials or observed firewall blocks.

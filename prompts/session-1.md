Read AGENTS.md first.

Goal
Build the world in ref/Image_B.png as a static Three.js scene in this
repo. Put it in its own module and on its own page, so the narrator
never loads. Leave the existing level, player and narrator code
untouched. No gameplay, physics or player.

Set up first
Add an in-app capture: the page renders a frame and saves it to shots/
through a dev-server endpoint. Use that for every look at your work,
with a fresh filename each time. You may add a plugin to the Vite
config for this; do not alter the existing token endpoint.

How to work
Before building, write down how you read the image: layout, what
repeats, and which features are geometry, surface or lighting. Then
build; do not wait for me.

Capture after each meaningful change and compare against the reference
before continuing.

Means are yours: Three.js, and Blender through the wrapper. No
generation APIs.

Budget
2 hours. Stop when it reads as Image B or the budget is spent.

The triangle and draw-call caps in AGENTS.md do not apply to this
session. Report both counts at the end.

Frames to save
- At about 30 minutes: shots/b-30min.jpg, then keep going.
- At the end: shots/b-final.jpg, from a fixed camera matching the
  image's view.

Commit those two frames with the branch. Other captures stay untracked.

Finish
Branch: codex/world-63. Commit and push before stopping.

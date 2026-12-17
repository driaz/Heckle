# World 63 rendering comparison

Branched from `codex/controller-63` at `63b17ee` before merge. The playable
world now uses full-resolution ambient occlusion, 20 samples per pixel and
4× MSAA. The resolution cap stays at the pixel count of 1672 × 941. The
controller, models, world layout, narrator and original game are unchanged.

[Compare the spring, pine, Rusty and coin at actual size](../../../shots/render-quality-63.jpg)

## What caused the grid

The controller version shaded a half-size grid and calculated its sampling
offsets as if every window were 1672 × 941. A depth lookup could land on the
boundary of two pixels. Reconstructing a position using the requested UV and
the nearest pixel's depth introduced false changes in slope. These were
especially visible as checks or vertical stripes on smooth, curved surfaces.

I recreated the reported angle near the spring. Disabling ambient occlusion
removed the grid. Disabling sun shadows left it in place. At 1672 × 941,
raising the half-size pass from 10 to 40 samples still left stripes. At
1594 × 909, 4× MSAA alone softened edges but left the grid on the pad.
Increasing both render dimensions by 1.5 reduced it at the cost of 2.25
times as many pixels. Aligning the half-size pass to depth texels cleared
the red pad but left a fine pattern on the coil and coin.

The selected pass matches the depth buffer dimensions, uses actual pixel
spacing after resize and reconstructs positions at depth texel centres.
At full resolution, 20 samples cleaned up the metal better than 10. I saw
little extra benefit from 40 samples or the larger 5 × 5 filter. I retained
the 3 × 3 depth-aware filter. MSAA smooths the outlines of the ears, leaves
and spring. The colour buffer is never blurred to hide the pattern.

## Timing and reproducibility

Start the approved dev server and open the standalone page. The following
paths are relative to the local origin.

- `/world-63.html` plays the updated view.
- `/world-63.html?quality=baseline` plays with the controller branch's renderer settings in development.
- `/world-63.html?render-test=compare` saves two full frames and a comparison
  sheet under fresh names in `shots/`, then returns to play. Keep the tab in
  front until the run finishes.

The initial nine-way spring orbit at 1594 × 909 averaged 60 FPS for every
setting, including the independent MSAA, full-size shading and increased
resolution tests. One intermediate wider run yielded stills only. The final
test used the busier opening view with animated Rusty at 1672 × 941. It ran
the same orbit in both orders, excluding 30 warm-up frames per pass. These
are browser animation frame intervals on this machine, with 240 samples per
setting. A refresh-limited average cannot measure spare GPU capacity.

| Setting | Average FPS | 95th percentile frame time |
| --- | ---: | ---: |
| Controller baseline | 60.0 | 17.0 ms |
| Updated | 60.0 | 19.0 ms |

The slower frames took 2 ms longer at the 95th percentile. The larger shade
buffer and multisampling use more memory and GPU work. Slower devices and
other refresh rates remain untested. The painted sky is still fixed and the
pixel cap can still soften the image on large, high-density displays.

Scene geometry remains at 1,014,670 triangles within the World 63 session's
2,000,000 triangle and 400 call limits. Both fixed frames submitted 1,695,867
triangles in 161 calls including the shadow pass. The final timed orbit frame
submitted 1,014,674 triangles in 115 calls with cached shadows. The selected
sheet matches the game-written JPEG byte for byte. ESLint, Git whitespace
checks and `node tools/check-controller.js` passed, including the full route,
jump timing and respawn checks.

## Outside-sandbox commands

The approved local server from the controller session remained running on
port 5173. Each command below required individual approval.

- `git checkout -b codex/render-quality-63 codex/controller-63`
- `open 'http://localhost:5173/world-63.html?render-test'`
- `open 'http://localhost:5173/world-63.html?render-test=timing'`
- `open 'http://localhost:5173/world-63.html?render-test=compare'`
- `git add -f -- src/world63/render.js src/world63/play.js src/world63/compare.js shots/render-quality-63.jpg docs/sessions/codex/render-quality-63.md`
- `git commit -m "Align World 63 ambient occlusion to depth pixels and compare frame pacing"`
- `git push -u origin codex/render-quality-63`

No firewall or sandbox denials. No package changes, production builds or
narrator sessions. The existing untracked dev script was left untouched.

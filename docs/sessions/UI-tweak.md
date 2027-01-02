# World 63 HUD layout

January 1, 2027 · `codex/UI-tweak` from `9a6e73e`

The page places Grumple at the top right at its existing size. At 480 CSS
pixels wide or less the panel starts below the status strip on the right.
The canvas draws hearts and coins at the top left and Tail spin at the
bottom left. The controls hint, audio prompt and optional tuning and pad
displays leave space for the new positions. Removed unused coin badge CSS.
Gameplay, avatar, narrator and LiveKit code are unchanged.

All 130 Node tests passed. ESLint passed on both changed JavaScript files
and the Git whitespace check passed. A temporary game capture helper
composited the HUD, offline preview portrait and controls using measured
page layout. I inspected all three fresh frames and removed the helper.
These are layout previews. Live video, sound and session controls were
not exercised. No live session or token request ran.

| Local capture in shots/ | Size | Triangles | Draw calls |
| --- | --- | ---: | ---: |
| b-1798863139811-e4859834.jpg | 1440 × 810 | 1,347,660 | 145 |
| b-1798863139826-713a4c51.jpg | 640 × 360 | 1,347,660 | 145 |
| b-1798863139839-c8591088.jpg | 390 × 844 | 1,021,878 | 89 |

The existing scene exceeds the default triangle budget. The HUD changes
add no WebGL geometry or draw calls. No images or sounds were generated
as assets. The only individual approval was for
`open 'http://localhost:5174/world-63.html?grumple=preview&hud-shots'`.
The launcher and branch Git operations were pre-approved. No commands
were refused and no sandbox or firewall denials occurred. The existing
untracked files were left alone.

## Smaller hearts and coins

Scaled the upper-left strip to 75% of its prior width and height, reducing
its footprint by 43.75% at the same inset. The transform ends before the
attack prompt and results screen. All 130 tests, HUD lint and the Git
whitespace check passed. The running dev server reloaded the HUD.

The owner approved `open 'http://localhost:5174/world-63.html?review=tail&hitboxes=1'`.
The offline review wrote these local frames under `shots/`.

| Capture | Triangles | Draw calls |
| --- | ---: | ---: |
| b-1798863664674-c2129465.jpg (pose sheet) | 999,578 | 85 |
| b-1798863664699-bcec0aa3.jpg (HUD) | 1,347,756 | 147 |
| b-1798863664717-ca775bcc.jpg (hitboxes) | 1,353,660 | 191 |

I inspected the 1280 × 720 HUD frame. The smaller strip and coin count
are legible. This review excludes Grumple. The last two frames disable
frustum culling and exceed the triangle target. No scene changes, live
session, generated assets, refused commands, sandbox or firewall denials.

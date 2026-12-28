# World 63 meadow

The 60-second breeze and distant birds recording belongs here as
`meadow.wav` or `music-60s-f4cddfec3807.wav`. Keep just one copy.
The game loads it once alongside the selected music, and M mutes both.
Replay reuses the loop. With no recording present, the game skips the
ambience without a network request.

The player crossfades the last .65 seconds into the opening breeze
in memory and keeps the loop period at one minute. The gain and peak
cap are in the `ambience` settings in `src/world63/tuning.js`.

import { randomUUID } from 'node:crypto'
import { AccessToken, TrackSource } from 'livekit-server-sdk'
import { getLevelGuide } from '../src/config/level.js'

const PATH = '/api/livekit-token'

const world63 = `Speak directly to the player as “you”. Never call the player by the character’s name.

World 63 is a course of floating grass islands. You can run, jump and flip with a second jump in the air. If you fall, you return to the last island you reached. A fall names that island's area. There are 25 collectible coins across the main route and side paths. The three Tiny Troublemakers patrol their own lawns. When they spot you, they chase you and then return to their patrols. Contact does no damage.

Start lawn — You start on the long grassy island. The first Tiny Troublemaker patrols near the first star spring. Landing on a star compresses the spring and launches you upward. The path climbs stone steps to a gap of 0.51 units.

Summit stairs — Across the gap, the second Tiny patrols the first landing. More stairs climb to a high terrace with three coins. The main route crosses a gap of 1.59 units to the floating orange blocks and another 0.41 units to the flag terrace.

Flag terrace — The flag stands above the terraces. The route drops across a gap of 0.85 units to a small island with a coin at the near end of a rope bridge.

Bridge islands — The wooden bridge leads to the far bank. The next jump crosses a gap of 0.49 units to the foot of the plaza stairs.

Plaza — The stairs lead up to a broad lawn with the second star spring and the third Tiny. Small islands with coins branch off to the side. The main path crosses the plaza and climbs a turning flight of stairs.

Upper walk — The stairs turn back onto a high path. It bends toward the fort. A final flight of steps leads to the courtyard.

The fort — Reaching the fort grounds marks the checkpoint once. Play continues there. Collecting every coin is optional.

Coin islands — Other paths away from the main route include low stepping stones, a high coin garden, pairs of islands linked by bridges and an arc of coins over a gap.`

export function guideForQuery(search) {
  const levels = new URLSearchParams(search).getAll('level')
  if (!levels.length) return getLevelGuide()
  return levels.length === 1 && levels[0] === 'world63' ? world63 : null
}

/**
 * Vite plugin: serves POST /api/livekit-token from the dev and preview servers.
 * The token is signed here with LIVEKIT_API_KEY / LIVEKIT_API_SECRET, which never reach the
 * browser. Each call names a fresh room, so each call gets its own narrator session.
 */
export default function livekitToken(env) {
  async function handle(req, res, next) {
    if (req.url.split('?')[0] !== PATH) return next()
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    if (req.method !== 'POST') {
      res.statusCode = 405
      return res.end(JSON.stringify({ error: 'POST only' }))
    }
    const guide = guideForQuery(req.url.slice(PATH.length))
    if (guide === null) {
      res.statusCode = 400
      return res.end(JSON.stringify({ error: 'Unknown level' }))
    }
    const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = env
    if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
      res.statusCode = 503
      return res.end(JSON.stringify({ error: 'LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET are not all set' }))
    }
    const id = randomUUID().slice(0, 8)
    const token = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
      identity: `player-${id}`,
      ttl: '10m', // time allowed to join, not the session length
      metadata: guide, // the narrator reads the level description from here
    })
    // Watch, send events, and publish the mic so the narrator can hear the player. Nothing else.
    token.addGrant({
      room: `heckle-${id}`,
      roomJoin: true,
      canSubscribe: true,
      canPublish: true,
      canPublishSources: [TrackSource.MICROPHONE],
      canPublishData: true,
    })
    res.end(JSON.stringify({ url: LIVEKIT_URL, token: await token.toJwt() }))
  }

  return {
    name: 'heckle-livekit-token',
    configureServer: (server) => { server.middlewares.use(handle) },
    configurePreviewServer: (server) => { server.middlewares.use(handle) },
  }
}

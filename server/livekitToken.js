import { randomUUID } from 'node:crypto'
import { AccessToken, TrackSource } from 'livekit-server-sdk'
import { getLevelGuide } from '../src/config/level.js'

const PATH = '/api/livekit-token'

const world63 = `Speak directly to the player as “you”. Never call the player by the character’s name.

World 63 is a course of floating grass islands. You can run, jump and flip with a second jump in the air. Your two attacks are a stomp from above and a tail spin. A stomp bounces you back up. One tail spin can hit several enemies.

You start with five hearts. An enemy hit or a fall costs one heart and gives you brief protection from further damage. A fall returns you to the last island you reached. Falling during protection costs nothing. If a hit knocks you off an island, the fall costs no extra heart even if protection expires on the way down.

There are 25 coins. The 10th and 20th coins each restore one heart if you have fewer than five. Losing your last heart ends the run. A new run starts automatically after 1.65 seconds.

Start lawn — A Tiny Troublemaker and two Angry Dumplings patrol the starting island. Tiny Troublemakers chase you, dive and skid. The skid can hurt you. One hit beats a Tiny Troublemaker. An Angry Dumpling attacks in three bounds. It can hit you while it’s in the air. It moves faster after the first hit. A second hit beats it.

The two star-shaped pads in World 63 are launch springs. Each compresses when you land on it and launches you upward. The first is on the starting island. Stone steps lead to a small gap.

Summit stairs — A second Tiny Troublemaker patrols the first landing. Stairs lead up to three coins. A wide gap separates the summit from the floating orange blocks. A small gap follows the blocks.

Flag terrace — A third Angry Dumpling patrols the terrace near the blocks. The route passes the flag and drops across a gap to a small island with a coin.

Bridge islands — A wooden rope bridge leads to the far bank. A small gap separates the bank from the plaza stairs.

Plaza — The broad lawn has the second launch spring, a third Tiny Troublemaker and two Grumpy Cubes. Each cube jumps and slams down. It can hit you on the way down or with the shockwave if you’re on the ground nearby when it lands. Two hits beat a Grumpy Cube.

Upper walk — The stairs turn back onto a high path. A Puffball patrols the path. Puffballs spin up and roll toward you. The roll can hurt you. One hit beats a Puffball. The final stairs lead to the fort.

The fort — Reaching the fort grounds marks a checkpoint. A second Puffball patrols the lawn by the gate. The doors start partly open and swing wide when you reach the doorway. After reaching the fort, collecting the star behind it ends the run with a win. Play again starts a new run.

Coin islands — Side paths include stepping stones, islands linked by bridges and an arc of coins over a gap. Collecting coins is optional.`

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

import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { createWorld } from '../src/world63/world.js'
import { gaps, start, route } from '../src/world63/route.js'
import { rectangle, inset } from '../src/world63/collision.js'
import { movement as tune } from '../src/world63/tuning.js'
import { createPlayer, tick } from '../src/world63/controller.js'
import { followCamera } from '../src/world63/follow.js'

const origin = new Vector3()
const track = [rectangle(origin, 100, 10)]
const run = { x: 1 }

function until(player, input, done) {
  for (let n = 1; n <= 300; ++n) {
    player.step(input)
    if (done()) return n*tick
  }
  assert.fail('Timed out at ' + player.position.toArray())
}

function jump(held) {
  const player = createPlayer(track, origin)
  const { position, velocity } = player
  const accelerate = until(player, run, () => velocity.x === tune.runSpeed)
  const takeoff = position.x
  let height = 0
  player.step({ ...run, held, pressed:true })
  const duration = tick + until(player, { ...run, held }, () => {
    height = Math.max(position.y, height)
    return player.grounded
  })
  const range = position.x - takeoff
  const stop = until(player, {}, () => velocity.x === 0)
  return { height, range, duration, accelerate, stop }
}

const full = jump(true), tap = jump(false)
console.table({ full, tap })
assert(full.height > tap.height && tap.height > 0)
assert(full.accelerate < .2 && full.stop < .15)

const edge = [rectangle(origin, 2, 2)]
for (const [delay, allowed] of [[.05,true], [.15,false]]) {
  const p = createPlayer(edge, origin)
  until(p, run, () => !p.grounded)
  for (let i=0; i<Math.round(delay/tick); ++i) p.step(run)
  p.step({ pressed:true, held:true })
  assert.equal(p.velocity.y > 0, allowed)
}

const early = createPlayer(track, origin)
early.step({ pressed:true, held:true })
until(early, { held:true }, () => early.velocity.y < 0 && early.position.y < .5)
early.step({ pressed:true, held:true })
until(early, { held:true }, () => early.grounded)
early.step({ held:true })
assert(early.velocity.y > 0)
until(early, { held:true }, () => early.grounded)
early.step({ held:true })
assert(early.grounded, 'Holding jump must not cause a third jump')

const surfaces = []
const { scene } = createWorld(null, surfaces)
let triangles = 0, meshes = 0
scene.traverse(o => {
  if (!o.isMesh) return
  triangles += (o.geometry.index ?? o.geometry.attributes.position).count / 3 * (o.isInstancedMesh ? o.count : 1)
  ++meshes
})
console.log({ triangles, meshes, surfaces: surfaces.length })
for (const s of surfaces) {
  assert(inset(s,s.center) > 0)
  assert(Number.isFinite(s.height(s.center)))
}
const openings = gaps(surfaces)
console.table(openings.map(({label,width}) => ({
  crossing: label ?? 'Walkable seam', width, margin: full.range - width,
})))
for (const {label,width} of openings) {
  assert(width < full.range)
  if (!label) assert(width < tune.footRadius*2)
}

// Steer and brake using the same normalized inputs as a standard gamepad.
// Start each leg from rest. Never write position, velocity or contact state.
const events = []
const player = createPlayer(surfaces, start, name => events.push(name))
const { position, velocity } = player
const view = followCamera(surfaces)
view.update(position, 0, true)
for (const [x,z,jump] of route) {
  for (let i = 0; i < 240; i++) {
    const dx = x-position.x, dz = z-position.z, d = Math.hypot(dx,dz)
    const speed = Math.hypot(velocity.x,velocity.z)
    if (d < .06 && speed < .01 && player.grounded) break
    const brake = speed**2 / (2*(player.grounded ? tune.braking : tune.airBraking))
    const m = d < .05 || d < brake ? 0 : Math.min(1,d*5)/d
    const reset = player.step({ x:dx*m, z:dz*m, pressed:!!jump && i===0, held:!!jump })
    assert(!reset)
    view.update(position,tick)
    assert(Number.isFinite(view.camera.position.length()))
  }
  assert(player.grounded && Math.hypot(x-position.x,z-position.z) < .06, 'Missed ' + [x,z])
}
assert.deepEqual(events, ['reached-the-fort'])
const lastIsland = player.island
until(player, { x:1 }, () => events.includes('respawn'))
assert.deepEqual(events, ['reached-the-fort','death','respawn'])
assert(player.grounded && velocity.length() === 0)
assert(surfaces.some(s => s.island === player.island && inset(s,position) > 0))
console.log('Reached fort on island', lastIsland, 'and respawned on', player.island)

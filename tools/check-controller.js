import assert from 'node:assert/strict'
import { Matrix4, Vector3 } from 'three'
import { createWorld } from '../src/world63/world.js'
import { gaps, start, route } from '../src/world63/route.js'
import { rectangle, inset } from '../src/world63/collision.js'
import { goal, movement as tune } from '../src/world63/tuning.js'
import { createPlayer, tick } from '../src/world63/controller.js'
import { followCamera } from '../src/world63/follow.js'
import { coinCounter } from '../src/world63/coins.js'

const origin = new Vector3()
const track = [rectangle(origin, 100, 10)]
const run = { x: 1 }

function until(player, input, done) {
  for (let n = 1; n <= 480; ++n) {
    player.step(input)
    if (done()) return n*tick
  }
  assert.fail('Timed out at ' + player.position.toArray())
}

function jump(held, second = false) {
  const player = createPlayer(track, origin)
  const { position, velocity } = player
  const accelerate = until(player, run, () => velocity.x === tune.runSpeed)
  const takeoff = position.x
  let height = 0, lift = 0, jumped = false
  player.step({ ...run, held, pressed:true })
  const input = { ...run, held }
  const duration = tick + until(player, input, () => {
    height = Math.max(position.y, height)
    input.pressed = second && !jumped && velocity.y <= 0
    if (input.pressed) {
      jumped = true
      lift = position.y
    }
    if (velocity.y <= 0 && player.flip > 0) assert.equal(player.flip,1)
    return player.grounded
  })
  const range = position.x - takeoff
  const stop = until(player, {}, () => velocity.x === 0)
  return { height, range, duration, accelerate, stop, secondLift: jumped ? height-lift : 0 }
}

const full = jump(true), tap = jump(false), double = jump(true,true)
console.table({ full, tap, double })
assert(Math.abs(double.secondLift - tune.doubleJumpHeight) < .001)
assert(double.range > full.range)
assert(full.height > tap.height && tap.height > 0)
assert(full.accelerate < .2 && full.stop < .15)

const edge = [rectangle(origin, 2, 2)]
for (const [delay, allowed] of [[.05,true], [.15,false]]) {
  const p = createPlayer(edge, origin)
  until(p, run, () => !p.grounded)
  for (let i=0; i<Math.round(delay/tick); ++i) p.step(run)
  p.step({ pressed:true, held:true })
  assert(p.velocity.y > 0)
  assert.equal(p.flip === 0, allowed, 'Only a late ledge press should use the flip')
  if (allowed) {
    p.step({})
    p.step({ pressed:true })
    assert(p.flip > 0)
  }
  until(p, run, () => p.grounded)
  assert.equal(p.flip,0)
  p.step({pressed:true, held:true})
  p.step({})
  p.step({pressed:true})
  assert(p.flip > 0, 'Respawn restores the second jump')
}

for (const delay of [.1,.36,.52]) {
  const p = createPlayer(track, origin)
  until(p, run, () => p.velocity.x === tune.runSpeed)
  for (let i=0;i<Math.round(delay/tick);i++) p.step({ ...run, held:true, pressed:i===0 })
  p.step(run) // release before tapping again
  const y = p.position.y
  p.step({ x:-1, pressed:true })
  assert(p.flip > 0 && p.velocity.y > 0)
  const v = p.velocity.y
  p.step({ x:-1, pressed:true })
  assert(p.velocity.y < v, 'No third lift')
  until(p, { x:-1 }, () => p.velocity.y <= 0)
  assert(Math.abs(p.position.y-y-tune.doubleJumpHeight)<.002)
  assert.equal(p.flip,1)
  assert(p.velocity.x < 0)
  until(p, {}, () => p.grounded)
  assert.equal(p.flip,0)
  p.step({ pressed:true })
  p.step({})
  p.step({ pressed:true })
  assert(p.flip > 0, 'Landing restores the second jump')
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
const { scene, coins } = createWorld(null, surfaces)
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
  crossing: label ?? 'Walkable seam', width, single: full.range - width, double: double.range - width,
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

const counter = coinCounter(coins)
assert.equal(counter.total,25)
const matrix = new Matrix4()
function checkCoins(angle) {
  for (const { placements, batches } of coins) {
    for (const mesh of batches) {
      assert.equal(mesh.count, placements.length)
      placements.forEach(([point, radius, yaw], i) => {
        mesh.getMatrixAt(i, matrix)
        const center = new Vector3().setFromMatrixPosition(matrix)
        const face = new Vector3().setFromMatrixColumn(matrix, 2)
        const expected = new Vector3(Math.sin(yaw+angle), 0, Math.cos(yaw+angle))
        assert(center.distanceTo(point) < 1e-5, 'Coin moved off its pickup')
        assert(face.distanceTo(expected.multiplyScalar(radius)) < 1e-5, 'Coin parts out of sync')
      })
    }
  }
}
checkCoins(0)
for (let i = 0; i < 75; i++) counter.update(1/60)
checkCoins(Math.PI/2)
for (const { placements, batches } of coins) {
  for (const [point] of placements.slice()) {
    assert(!counter.collect(point.clone().setY(point.y+2)))
    const feet = point.clone().setY(point.y-.5)
    counter.collect(feet)
    assert(!counter.collect(feet), 'No duplicate pickups')
    checkCoins(Math.PI/2)
    counter.update(5)
    checkCoins(Math.PI/2)
  }
  assert(batches.every(mesh => !mesh.visible))
}
assert.equal(counter.count,counter.total)
console.log('Collected all', counter.total, 'coins once')

// Continue from the forecourt across the wall. Include both early and
// late second presses, and leave the original route/map landmarks intact.
const star = new Vector3(goal.x,0,goal.z)
const court = surfaces.find(s=>s.island===59)
star.y = court.height(star)
assert(inset(court,star)>1)
for (const second of [30,36,42,48,54]) {
  const [x,z] = route.at(-1)
  const crossing = createPlayer(surfaces,new Vector3(x,star.y,z),()=>{})
  for (let n=0;n<240;n++) {
    const {position:p,velocity:v} = crossing
    const dx = star.x-p.x, dz = star.z-p.z, d = Math.hypot(dx,dz)
    const brake = (v.x*v.x+v.z*v.z)/(2*tune.airBraking)
    const m = d<.05 || d<brake ? 0 : Math.min(1,d*5)/d
    assert(!crossing.step({x:dx*m,z:dz*m,pressed:n===0 || n===second,held:true}))
    if (crossing.grounded) break
  }
  assert(crossing.grounded && crossing.position.distanceTo(star)<.09)
}
console.log('Reached star behind fort with second press at 250–450 ms')
counter.reset()
assert.equal(counter.count,0)
checkCoins(0)

// Give each spring the most generous possible flight. Even if Rusty
// could spend the entire flight at full speed and fall all the way to
// the void, neither spring puts the star within reach.
for (const spring of surfaces.filter(s=>s.setSpringOffset)) {
  const height = spring.center.y+tune.springHeight+tune.doubleJumpHeight-tune.fallLimit
  const seconds = Math.sqrt(2*tune.springHeight/tune.gravity) +
    Math.sqrt(2*tune.doubleJumpHeight/tune.gravity) + Math.sqrt(2*height/tune.gravity)
  const distance = Math.hypot(spring.center.x-star.x,spring.center.z-star.z)
  assert(distance>seconds*tune.runSpeed+2)
  console.log('Spring distance to star',distance.toFixed(2),'generous range', (seconds*tune.runSpeed).toFixed(2))
}

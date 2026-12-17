import { Vector3 } from 'three'
import { floorBelow, inset, slide } from './collision.js'
import { movement as tune } from './tuning.js'

export const tick = 1 / 120

function worldEvent(name, position) {
  console.log('[World 63]', name, position.toArray())
}

export function createPlayer(surfaces, start, emit = worldEvent) {
  const position = start.clone()
  const velocity = new Vector3()
  const previous = start.clone()
  const checkpoint = start.clone()
  let support = floorBelow(surfaces, start, start.y + tune.stepHeight)
  position.y = checkpoint.y = support.height(start)
  const lawns = surfaces.filter(s => s.island !== null)
  let island = support.island
  let grace = 0, buffer = 0, finished = false

  function remember() {
    // A slab, bridge end or pad may be above the lawn. Floating crossings
    // never steal the last island checkpoint.
    let lawn = support.island !== null ? support : null
    if (!lawn) {
      for (const s of lawns) {
        if (inset(s, position) < 0) continue
        const h = s.height(position)
        if (h <= position.y && position.y - h < 1.3 && (!lawn || h > lawn.center.y)) lawn = s
      }
    }
    if (!lawn || island === lawn.island) return
    island = lawn.island
    // Pull the landing inward, without moving under a higher terrace.
    checkpoint.copy(position)
    const candidate = position.clone()
    for (let i = 0; i < 10 && inset(lawn, checkpoint) < .32; i++) {
      candidate.lerp(lawn.center, .17)
      const floor = floorBelow(surfaces, candidate, Infinity)
      if (!floor || floor.height(candidate) > position.y + tune.stepHeight) break
      checkpoint.copy(candidate).setY(floor.height(candidate))
    }
    if (!finished && [59, 60, 61].includes(island)) {
      finished = true
      emit('reached-the-fort', position)
    }
  }

  function step({ x = 0, z = 0, pressed = false, held = false }) {
    previous.copy(position)
    if (pressed) buffer = tune.jumpBuffer
    if (support) grace = tune.ledgeGrace
    if (buffer > 0 && grace > 0) {
      buffer = grace = 0
      support = null
      velocity.y = tune.jumpSpeed
    }
    buffer = Math.max(0, buffer - tick)
    grace = Math.max(0, grace - tick)

    const moving = x || z
    const rate = support ? (moving ? tune.acceleration : tune.braking)
      : (moving ? tune.airAcceleration : tune.airBraking)
    const dx = x*tune.runSpeed - velocity.x, dz = z*tune.runSpeed - velocity.z
    const fraction = Math.min(1, rate*tick / Math.hypot(dx, dz))
    velocity.x += dx * fraction
    velocity.z += dz * fraction
    if (!held) velocity.y = Math.min(velocity.y, tune.releaseSpeed)
    position.addScaledVector(velocity, tick)
    position.y -= .5 * tune.gravity * tick**2
    velocity.y -= tune.gravity * tick

    const climb = support ? tune.stepHeight : 0
    slide(surfaces, previous, position, velocity, climb, tune.footRadius)
    const floor = velocity.y <= 0 && floorBelow(surfaces, position, previous.y + climb, tune.footRadius)
    if (floor && floor.height(position) >= position.y - climb) {
      support = floor
      position.y = floor.height(position)
      velocity.y = 0
      remember()
    } else {
      support = null
    }
    if (position.y < tune.fallLimit) {
      emit('death', position)
      position.copy(checkpoint)
      velocity.set(0, 0, 0)
      grace = buffer = 0
      support = floorBelow(surfaces, checkpoint, checkpoint.y + .001, tune.footRadius)
      emit('respawn', position)
      return true
    }
    return false
  }

  return { position, velocity, step, get grounded() { return !!support }, get island() { return island } }
}

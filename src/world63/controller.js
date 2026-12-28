import { Vector3 } from 'three'
import { floorBelow, inset, slide } from './collision.js'
import { movement as tune } from './tuning.js'

export const tick = 1 / 120

export function worldEvent(name, position) {
  console.log('[World 63]', name, position.toArray?.() ?? position)
}

export function createPlayer(surfaces, start, emit = worldEvent) {
  const position = start.clone()
  const velocity = new Vector3()
  const previous = start.clone()
  const checkpoint = start.clone()
  let support = floorBelow(surfaces, start, start.y + tune.stepHeight)
  position.y = checkpoint.y = support.height(start)
  const gate = surfaces.find(s=>s.gate)?.gate
  const lawns = surfaces.filter(s => s.island !== null)
  let island = support.island
  let grace = 0, buffer = 0, finished = false
  let usedDouble = false, flip = 0, flipDuration = 0
  let spring = null, springTicks = 0, launched = false
  let springCompression = null

  function remember() {
    // A slab, bridge end or pad may be above the lawn. Floating crossings
    // never steal the last island checkpoint.
    let lawn = support.island !== null ? support : null
    if (!lawn) {
      for (const s of lawns) {
        // Bridge rails can catch a boot just outside the bank. Give the
        // checkpoint the same foot overhang as a direct lawn landing.
        if (inset(s, position) < -tune.footRadius) continue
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

  function advance(pos, speed, x, z, grounded) {
    previous.copy(pos)
    const moving = x || z
    const rate = grounded ? (moving ? tune.acceleration : tune.braking)
      : (moving ? tune.airAcceleration : tune.airBraking)
    const dx = x*tune.runSpeed - speed.x, dz = z*tune.runSpeed - speed.z
    const fraction = Math.min(1, rate*tick / Math.hypot(dx, dz))
    speed.x += dx * fraction
    speed.z += dz * fraction
    pos.addScaledVector(speed, tick)
    pos.y -= .5 * tune.gravity * tick**2
    speed.y -= tune.gravity * tick

    const climb = grounded ? tune.stepHeight : 0
    slide(surfaces, previous, pos, speed, climb, tune.footRadius)
    gate?.limitJump(previous,pos,speed)
    const floor = speed.y <= 0 && floorBelow(surfaces, pos, previous.y + climb, tune.footRadius, previous.y)
    return floor && floor.height(pos) >= pos.y - climb ? floor : null
  }

  // Only probe on a fresh press during descent. A floor just ahead can
  // catch a buffered jump, while a ledge behind us must never eat a rescue.
  function landingSoon(x, z) {
    if (velocity.y >= 0) return false
    const pos = position.clone(), speed = velocity.clone()
    for (let t = tick; t < tune.jumpBuffer; t += tick) {
      if (advance(pos, speed, x, z, false)) return true
    }
    return false
  }

  function step({ x = 0, z = 0, pressed = false, held = false }, onJump, onSpring, onGate) {
    if (spring) {
      // At 120 Hz, load the coil for 10 ticks and return through neutral
      // in 6. Carry the incoming horizontal speed through the brief contact.
      springTicks++
      if (springTicks <= 16) {
        const phase = springTicks <= 10 ? springTicks/10 : (16-springTicks)/6
        springCompression = Math.sin(phase*Math.PI/2)
        spring.setSpringOffset(-.24 * springCompression)
        position.y = spring.height(position)
        if (springTicks === 16) {
          springCompression = null
          launched = true
          velocity.y = Math.sqrt(2*tune.gravity*tune.springHeight)
          onSpring?.()
        }
        return false
      }
      // Damped overshoot after the boots leave the star.
      const t = (springTicks-16)*tick
      spring.setSpringOffset(t < .45 ? .21*Math.exp(-11*t)*Math.sin(35*t) : 0)
      if (t >= .45) spring = null
    }
    if (pressed) buffer = tune.jumpBuffer
    if (support) grace = tune.ledgeGrace
    if ((pressed || buffer > 0) && (support || grace > 0)) {
      buffer = grace = 0
      support = null
      velocity.y = tune.jumpSpeed
      onJump?.(false)
    } else if (pressed && !usedDouble && !landingSoon(x, z)) {
      buffer = 0
      usedDouble = true
      velocity.y = Math.sqrt(2*tune.gravity*tune.doubleJumpHeight)
      flipDuration = Math.min(tune.flipTime, velocity.y/tune.gravity - tick)
      onJump?.(true)
    }
    buffer = Math.max(0, buffer - tick)
    grace = Math.max(0, grace - tick)
    if (!held && !usedDouble && !launched) velocity.y = Math.min(velocity.y, tune.releaseSpeed)
    if (usedDouble) flip = Math.min(1, flip + tick/flipDuration)
    support = advance(position, velocity, x, z, !!support)
    if (gate?.update(position,tick)) onGate?.()
    if (support) {
      usedDouble = launched = false
      flip = 0
      position.y = support.height(position)
      velocity.y = 0
      if (support.setSpringOffset) {
        spring = support
        springCompression = 0
        springTicks = grace = buffer = 0
        support = null
      } else remember()
    }
    if (position.y < tune.fallLimit) {
      emit('death', position)
      position.copy(checkpoint)
      velocity.set(0, 0, 0)
      grace = buffer = flip = 0
      usedDouble = launched = false
      support = floorBelow(surfaces, checkpoint, checkpoint.y + .001, tune.footRadius)
      emit('respawn', position)
      return true
    }
    return false
  }

  function reset() {
    gate?.reset()
    spring?.setSpringOffset(0)
    spring = springCompression = null
    support = floorBelow(surfaces, start, start.y + tune.stepHeight)
    checkpoint.copy(start).setY(support.height(start))
    position.copy(checkpoint)
    velocity.set(0,0,0)
    island = support.island
    grace = buffer = flip = springTicks = 0
    finished = usedDouble = launched = false
  }

  function bounce(height, top) {
    support = null
    grace = buffer = flip = 0
    usedDouble = false
    launched = true
    position.y = Math.max(position.y, top)
    velocity.y = Math.sqrt(2*tune.gravity*height)
  }

  return {
    position, velocity, step, reset, bounce,
    get reachedFort() { return finished },
    get grounded() { return !!support },
    get springCompression() { return springCompression },
    get island() { return island },
    get flip() { return flip },
  }
}

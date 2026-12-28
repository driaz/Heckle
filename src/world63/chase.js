import { MathUtils, Vector3 } from 'three'
import { inset } from './collision.js'
import { troublemakers as tune } from './tuning.js'

// Clip a line segment against an obstacle's convex footprint. A little
// clearance for movement keeps the coat off the sides of trees and pads.
export function blocked(obstacles, a, b, clearance) {
  for (const obstacle of obstacles) {
    if (obstacle.gate?.passable) continue
    let enter = 0, exit = 1
    for (const edge of obstacle.edges) {
      const from = edge.x*a.x + edge.z*a.z - edge.offset + clearance
      const to = edge.x*b.x + edge.z*b.z - edge.offset + clearance
      if (from < 0 && to < 0) { enter = 2; break }
      if (from < 0) enter = Math.max(enter, from/(from-to))
      if (to < 0) exit = Math.min(exit, from/(from-to))
      if (enter > exit) break
    }
    if (enter <= exit) return true
  }
  return false
}

export function chase(actor, lawn, surfaces) {
  const ground = lawn.center.y
  const obstacles = surfaces.filter(s => s.depth && s.center.y > ground+.08 &&
    s.center.y-s.depth < ground+.53 && inset(s,actor.position) > -tune.sightRange-2)
  const pos = actor.position, next = new Vector3(), home = new Vector3()
  const start = new Vector3(), end = new Vector3()
  const dive = tune.dive
  let ready = 0
  let lastTarget = null
  let state = 'patrol', elapsed = 0, lost = 0, heading = 0, cooldown = 0

  function turn(yaw, dt) {
    const delta = yaw-actor.rotation.y
    const angle = Math.atan2(Math.sin(delta), Math.cos(delta))
    actor.rotation.y += MathUtils.clamp(angle, -12*dt, 12*dt)
    return Math.abs(angle) <= 12*dt
  }

  // The lawn is convex. A clear chord back to the exact patrol pose
  // guarantees a route home, even if Rusty circles behind a spring.
  function move(target, speed, stop, dt) {
    const dx = target.x-pos.x, dz = target.z-pos.z
    const distance = Math.hypot(dx, dz)
    if (distance < .001 || !turn(Math.atan2(dx,dz),dt) || distance <= stop+.001) return 0
    const step = Math.min(speed*dt, distance-stop)
    next.set(pos.x + dx*step/distance, ground, pos.z + dz*step/distance)
    if (inset(lawn,next) < tune.edgeMargin || blocked(obstacles,pos,next,.2) ||
        blocked(obstacles,home,next,.2)) return 0
    pos.copy(next)
    return step
  }

  function startDive(dx,dz,distance) {
    // Reserve the whole skid and a clear chord home before leaving the ground.
    // The tilted crest reaches farther ahead than the walking body.
    if (distance < .05 || dx*Math.sin(actor.rotation.y)+dz*Math.cos(actor.rotation.y) < .999*distance) return false
    const travel = Math.min(dive.travel,Math.max(.14,distance-.32))
    start.copy(pos)
    end.set(pos.x+dx*travel/distance,ground,pos.z+dz*travel/distance)
    return inset(lawn,end) >= tune.edgeMargin+.06 && !blocked(obstacles,pos,end,.38) &&
      !blocked(obstacles,home,end,.2)
  }

  function update(dt, target, onAlert) {
    // A parked player shouldn't trigger the same growl over and over.
    if (lastTarget && target.distanceToSquared(lastTarget) > 1) lastTarget = null
    cooldown = Math.max(0,cooldown-dt)
    const dx = target.x-pos.x, dz = target.z-pos.z
    const distance = Math.hypot(dx,dz)
    const level = target.y-ground
    if (state === 'patrol') {
      const ahead = dx*Math.sin(actor.rotation.y) + dz*Math.cos(actor.rotation.y)
      if (lastTarget || cooldown || distance > tune.sightRange || level < -.55 || level > 1.5 ||
          inset(lawn,target) < -.45 || (distance > 1.35 && ahead < .17*distance) ||
          blocked(obstacles,pos,target,0)) return null
      home.copy(pos)
      heading = actor.rotation.y
      state = 'alert'
      elapsed = lost = ready = 0
      onAlert?.()
    }

    elapsed += dt
    let step = 0, hop = 0
    if (state === 'alert') {
      turn(Math.atan2(dx,dz),dt)
      const t = Math.min(1,elapsed/tune.alertTime)
      hop = .075*4*t*(1-t)
      if (t === 1) state = 'chase'
    } else if (state === 'chase') {
      const visible = distance < tune.sightRange+1 && level > -.7 && level < 2.2 &&
        !blocked(obstacles,pos,target,0)
      if (visible) step = move(target,tune.chaseSpeed,dive.reach,dt)
      const close = visible && inset(lawn,target) >= 0 && distance <= dive.reach+.001
      ready = close && level >= -.25 && level <= .42 ? ready+dt : 0
      lost = close || (step && inset(lawn,target) >= 0) ? 0 : lost+dt
      if (ready >= .1 && startDive(dx,dz,distance)) {
        state = 'dive'
        elapsed = 0
      } else if (lost >= .85 || ready >= .5 || elapsed > 7) {
        state = 'return'
        lastTarget = target.clone()
      }
    } else if (state === 'dive') {
      // Constant speed through the air, matching entry speed into a braking skid.
      const air = MathUtils.clamp((elapsed-dive.launch)/(dive.land-dive.launch),0,1)
      const slide = MathUtils.clamp((elapsed-dive.land)/(dive.slide-dive.land),0,1)
      const split = (dive.land-dive.launch)/(dive.land-dive.launch+(dive.slide-dive.land)/2)
      pos.lerpVectors(start,end,air*split + (1-split)*slide*(2-slide))
      if (elapsed >= dive.end) {
        state = 'return'
        lastTarget = target.clone()
      }
    } else if (Math.hypot(home.x-pos.x,home.z-pos.z) > .001) {
      step = move(home,tune.chaseSpeed*.66,0,dt)
    } else if (turn(heading,dt)) {
      state = 'patrol'
      cooldown = 2
      return null
    }
    pos.y = lawn.grassHeight(pos) + hop
    return step
  }
  function reset() {
    state = 'patrol'
    elapsed = cooldown = ready = lost = 0
    lastTarget = null
  }
  return { update, reset, get state() { return state }, get diveTime() { return state === 'dive' ? elapsed : 0 } }
}

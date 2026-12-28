import { MathUtils, Vector3 } from 'three'
import { inset } from './collision.js'
import { dumplingBounds, puffRoll } from './tuning.js'

// Return the interval of this ray inside a convex footprint. Shrink
// grass by the body radius and expand steps, rails and trunks by it.
function interval(surface, origin, dir, margin, limit) {
  let enter = 0, exit = limit
  for (const edge of surface.edges) {
    const offset = edge.offset + margin - edge.x*origin.x - edge.z*origin.z
    const speed = edge.x*dir.x + edge.z*dir.z
    if (speed > 0) enter = Math.max(enter,offset/speed)
    else if (speed < 0) exit = Math.min(exit,offset/speed)
    else if (offset > 0) return null
    if (exit < enter) return null
  }
  return { enter, exit }
}

function angleDelta(from,to) {
  return Math.atan2(Math.sin(to-from), Math.cos(to-from))
}

export function hopperAttack(actor, lawn, surfaces, ground, hop, cycle, path, hopSound, { spin, roll, bounds }) {
  const tune = spin ? puffRoll : dumplingBounds
  const rotation = spin && actor.getObjectByName('Root').quaternion
  const previous = rotation?.clone()
  let sound
  const lawns = surfaces.filter(s => path.banks.includes(s.island))
  const neighbors = lawns.filter(s => s !== lawn)
  const obstacles = surfaces.filter(s => s.depth && s.center.y > lawn.center.y+.01 &&
    s.center.y-s.depth < lawn.center.y+.58)
  const home = new Vector3(), dir = new Vector3()
  const { launch, land, bounds:arcs } = actor.userData
  let hitTime, touchTime, hitTravel
  let state = 'patrol', elapsed = 0, cooldown = 0
  let heading, aim, distance, duration, hops, turns, initialPose, impactPhase, recoil
  let pullback = 0, returnYaw

  // Keep the extra run-up on the launch lawn, clear of stairs and fences.
  function windupRoom(p) {
    const back = dir.clone().negate()
    const limit = Math.min(tune.maxTravel-distance,distance*tune.pullback)
    let room = interval(lawn,p,back,tune.margin,limit)?.exit ?? 0
    for (const obstacle of obstacles) {
      const wall = interval(obstacle,p,back,-tune.margin,room)
      if (wall) room = Math.min(room,wall.enter)
    }
    return room
  }

  function acquire(target) {
    const p = actor.position
    const height = target.y-lawn.center.y
    if (height < (spin && !path.localOnly ? -1.65 : -.4) || height > 1.35) return false
    if ((!spin || path.localOnly) && !lawns.some(s => inset(s,target)>=-.12)) return false
    dir.subVectors(target,p).setY(0)
    const range = dir.length()
    if (range < .08 || range > tune.range) return false
    dir.divideScalar(range)
    const forward = Math.sin(actor.rotation.y)*dir.x + Math.cos(actor.rotation.y)*dir.z
    if (range > tune.near && forward < .1) return false

    // Only traverse intervals continuously connected to the starting lawn.
    const spans = lawns.map(s => interval(s,p,dir,tune.margin,tune.maxTravel)).filter(Boolean)
    distance = 0
    for (const span of spans.sort((a,b) => a.enter-b.enter)) {
      if (span.enter > distance+1e-6) break
      distance = Math.max(distance,span.exit)
    }
    for (const obstacle of obstacles) {
      const sight = interval(obstacle,p,dir,0,tune.maxTravel)
      if (sight && sight.enter < range && (!spin || path.localOnly || obstacle.barrier)) return false
      const wall = interval(obstacle,p,dir,-tune.margin,tune.maxTravel)
      if (wall) distance = Math.min(distance,wall.enter)
    }
    if (distance < tune.minRun || (!spin && distance < range-tune.margin-.22)) return false
    home.copy(p)
    heading = actor.rotation.y
    aim = heading + angleDelta(heading,Math.atan2(dir.x,dir.z))
    if (bounds) {
      bounds.enabled = true
      bounds.time = 0
    } else {
      pullback = windupRoom(p)
      const run = distance+pullback
      turns = Math.max(1,Math.round(run/(Math.PI*path.height)))
      duration = Math.max(.145,2*run/(tune.startSpeed+tune.endSpeed))
    }
    hops = Math.ceil(distance/.73)
    return true
  }

  function place(travel, yaw, time) {
    actor.position.copy(home).addScaledVector(dir,travel)
    actor.rotation.y = yaw
    ground(time)
    // Blend the slight height difference across overlapping grass banks.
    const upper = MathUtils.smoothstep(inset(lawn,actor.position),-.04,.06)
    if (upper < 1) {
      const lower = neighbors.find(s => inset(s,actor.position)>=0)
      if (lower) actor.position.y += (lower.grassHeight(actor.position)-
        lawn.grassHeight(actor.position))*(1-upper)
    }
  }

  // Cut the trip short at contact. Rock back along the already clear path
  // and finish at the nearest upright pose instead of snapping the spin.
  function impact() {
    if (state !== 'roll' && state !== 'bound') return
    const travelled = (actor.position.x-home.x)*dir.x+(actor.position.z-home.z)*dir.z
    if (state === 'bound') {
      // Finish the current arc in place, then settle without another leap.
      hitTime = elapsed
      touchTime = arcs.find(([up,down]) => up<=hitTime && hitTime<down)?.[1] ?? hitTime
      hitTravel = travelled
      distance = Math.max(0,travelled-.12)
      hops = Math.ceil(distance/.73)
      state = 'settle'
      elapsed = 0
      return
    }
    recoil = Math.min(.15,Math.max(0,travelled+pullback))
    distance = travelled-recoil
    hops = Math.ceil(Math.abs(distance)/.73)
    impactPhase = roll.time/roll.getClip().duration
    endWhirl()
    state = 'recoil'
    elapsed = 0
  }

  function endWhirl() {
    sound?.stopWhirl()
    sound = null
  }

  function stop() {
    endWhirl()
    // Rusty can intercept Puffball before he crosses his patrol point.
    returnYaw = distance<0 ? aim : aim+Math.PI
    if (distance<0) {
      dir.negate()
      distance = -distance
    }
    state = 'stop'
    elapsed = 0
    if (bounds) bounds.enabled = false
    else roll.enabled = false
    hop.weight = 1
    hop.enabled = true
  }

  // The GLB supplies the vertical arcs, squash and stretch. Keep the
  // planted frames still, moving only between the authored flight keys.
  function boundPose(time, travel, weight, yaw) {
    bounds.time = Math.min(time,bounds.getClip().duration-1e-6)
    bounds.weight = weight
    hop.weight = 1-weight
    place(travel,yaw,state==='windup' ? initialPose : 0)
  }

  function boundStep(before,target,audio) {
    const turn = MathUtils.smoothstep(elapsed,0,arcs[0][0])
    if (elapsed>=arcs[0][0]) state = before>=arcs.at(-1)[1] ? 'recover' : 'bound'
    let fraction = 0, landed = false
    for (const [i,[up,down]] of arcs.entries()) {
      fraction += tune.strides[i]*MathUtils.clamp((elapsed-up)/(down-up),0,1)
      if (before<down && elapsed>=down) landed = true
    }
    boundPose(elapsed,distance*fraction,MathUtils.smoothstep(elapsed,0,.1),
      heading+(aim-heading)*turn)
    if (landed && target) audio?.squish?.(false,actor.position.distanceTo(target))
    if (elapsed>=bounds.getClip().duration) stop()
  }

  function update(dt,target,localTime,audio) {
    cooldown = Math.max(0,cooldown-dt)
    if (state === 'patrol') {
      if (cooldown || !target || (localTime>launch && localTime<land) || !acquire(target)) return false
      initialPose = localTime
      state = 'windup'
      elapsed = 0
    }
    if (spin) previous.copy(rotation)
    const before = elapsed
    elapsed += dt
    if (bounds && (state==='windup' || state==='bound' || state==='recover')) {
      boundStep(before,target,audio)
    } else if (state==='settle') {
      const air = touchTime-hitTime
      const time = Math.min(elapsed,air+.05,arcs.find(([up]) => up>hitTime)?.[0]-hitTime || Infinity)
      const t = MathUtils.smoothstep(elapsed,air+.05,air+.20)
      boundPose(hitTime+time,MathUtils.lerp(hitTravel,distance,Math.min(1,elapsed/.13)),1-t,aim)
      if (before<air && elapsed>=air && target) audio?.squish?.(false,actor.position.distanceTo(target))
      if (t===1) stop()
    } else if (state === 'windup') {
      const t = Math.min(1,elapsed/tune.windup)
      const frame = initialPose >= land ? initialPose+(cycle-initialPose)*t :
        initialPose*(1-t)+(.14-.5*initialPose)*Math.sin(Math.PI*t)
      place(0,heading+(aim-heading)*MathUtils.smoothstep(t,0,1),frame)
      if (t === 1) {
        state = 'spin'
        elapsed = 0
        hop.enabled = false
        spin.enabled = true
        spin.time = 0
      }
    } else if (state === 'spin') {
      spin.time = Math.min(elapsed,spin.getClip().duration)
      place(-pullback*MathUtils.smoothstep(spin.time,0,spin.getClip().duration),aim,0)
      if (elapsed >= spin.getClip().duration) {
        spin.enabled = false
        roll.enabled = true
        roll.time = elapsed = 0
        state = 'roll'
      }
    } else if (state === 'roll') {
      const t = Math.min(1,elapsed/duration)
      // Integrate a linear speed ramp. Ground travel and spin use the
      // same fraction, so both keep accelerating right up to the stop.
      const progress = t*MathUtils.lerp(2*tune.startSpeed/(tune.startSpeed+tune.endSpeed),1,t)
      roll.time = (turns*progress%1)*roll.getClip().duration
      place(MathUtils.lerp(-pullback,distance,progress),aim,0)
      if (t === 1) stop()
    } else if (state === 'recoil') {
      const t = Math.min(1,elapsed/.19)
      const phase = MathUtils.lerp(impactPhase,Math.round(impactPhase),MathUtils.smoothstep(t,0,1))
      roll.time = phase%1*roll.getClip().duration
      place(distance+recoil*(1-t)**2,aim,0)
      if (t === 1) stop()
    } else if (state === 'stop') {
      const t = Math.min(1,elapsed/tune.pause)
      const face = hops ? returnYaw : heading
      place(distance,aim+angleDelta(aim,face)*MathUtils.smoothstep(t,.45,1),0)
      if (t === 1) {
        state = 'return'
        elapsed = 0
      }
    } else {
      // Hop home on the same safe segment, only moving while airborne.
      if (elapsed >= hops*cycle) {
        state = 'patrol'
        cooldown = tune.cooldown
        return false
      }
      const step = Math.floor(elapsed/cycle)
      const local = elapsed%cycle
      // Do not carry a stationary player home after they jump over the roll.
      // Wait on planted feet until the next hop has a clear landing.
      if (target && local >= launch && before <= step*cycle+launch &&
          Math.abs(target.y-actor.position.y)<.6) {
        const end = distance*(1-(step+1)/hops)
        const dx = target.x-home.x, dz = target.z-home.z
        const along = MathUtils.clamp(dx*dir.x+dz*dir.z,end,end+distance/hops)
        if (Math.hypot(dx-along*dir.x,dz-along*dir.z)<.52) {
          elapsed = before
          return true
        }
      }
      const air = MathUtils.clamp((local-launch)/(land-launch),0,1)
      const fraction = Math.min(1,(step+air)/hops)
      const turn = MathUtils.smoothstep(step+air,hops-1,hops)
      place(distance*(1-fraction),returnYaw+turn*angleDelta(returnYaw,heading),local)
      hopSound(before,elapsed,step,false,target,audio)
    }
    if (spin && (state === 'spin' || state === 'roll')) {
      if (sound !== audio || !target) endWhirl()
      if (target && audio?.whirl) {
        sound = audio
        const rate = dt > 0 ? previous.angleTo(rotation)/(2*Math.PI*dt) : 0
        sound.whirl(actor.position.distanceTo(target),rate)
      }
    }
    return true
  }
  function reset() {
    endWhirl()
    for (const clip of [spin,roll,bounds]) if (clip) clip.enabled = false
    hop.weight = 1
    hop.enabled = true
    state = 'patrol'
    cooldown = elapsed = 0
  }

  function cancel() {
    endWhirl()
    if (!bounds || state === 'patrol') return
    // The attack interrupted the patrol at home. Return along the same
    // checked line from the stomp point, without finishing another arc.
    distance = Math.max(0,(actor.position.x-home.x)*dir.x+(actor.position.z-home.z)*dir.z)
    hops = Math.ceil(distance/.73)
    stop()
    place(distance,aim,0)
  }

  return { update, impact, reset, cancel,
    get dangerous() {
      return state === 'roll' || (state === 'bound' &&
        arcs.some(([up,down]) => elapsed >= up && elapsed <= down))
    },
    get state() { return state } }
}

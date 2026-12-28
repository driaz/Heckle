import { MathUtils, Vector3 } from 'three'
import { floorBelow, inset, slide } from './collision.js'
import { blocked } from './chase.js'
import { sweepsBody } from './tail.js'
import { combat as tune, knockback, movement, tail, troublemakers } from './tuning.js'

const dive = troublemakers.dive
const clamp = MathUtils.clamp

// Sample the animation keys, never the skin. Debug shapes use this same sample.
export function sampleBody(body, shape) {
  const { npc, root, scale } = body
  const { actor, path, state, diveTime:t = 0 } = npc
  const a = actor.position, yaw = actor.rotation.y
  const lean = MathUtils.smoothstep(t,dive.launch,dive.land) *
    (1-MathUtils.smoothstep(t,dive.slide,dive.end))
  const air = clamp((t-dive.launch)/(dive.land-dive.launch),0,1)
  const pivot = state === 'spin' ? path.height*.5*(1-Math.cos(root.rotation.x)) : 0
  const roll = state === 'roll' || state === 'recoil'
  shape.x = a.x+.16*lean*Math.sin(yaw)
  shape.z = a.z+.16*lean*Math.cos(yaw)
  shape.base = a.y + (root && !roll ? root.position.y*scale-pivot :
    .64*troublemakers.scale*4*air*(1-air))
  shape.height = path?.height ?? tune.tinyHeight-.2*lean
  shape.top = shape.base+shape.height
  shape.yaw = yaw
  shape.cube = path?.name === 'grumpy_cube'
  shape.radius = shape.cube ? tune.cubeHalfWidth : path ? path.height*.5 : tune.tinyRadius
  shape.stomp = shape.radius+tune.stompMargin
  shape.attack = npc.dangerous ?? (state==='roll' || state==='bound' || state==='slam' ||
    (t >= dive.land-1e-8 && t < dive.slide))
  shape.ring = npc.slamRadius || 0
  return shape
}

// Clip relative motion to the interval with vertical overlap, then find
// closest approach inside that interval. Both endpoints move on every tick.
function sweep(a,b,from,p) {
  let lo = 0, hi = 1
  const above = from.y-a.top, endAbove = p.y-b.top
  const below = a.base-from.y-tune.bodyHeight, endBelow = b.base-p.y-tune.bodyHeight
  if ((above>=0 && endAbove>=0) || (below>=0 && endBelow>=0)) return false
  if (above>0) lo = above/(above-endAbove)
  if (below>0) lo = below/(below-endBelow)
  if (endAbove>0) hi = above/(above-endAbove)
  if (endBelow>0) hi = below/(below-endBelow)
  if (lo>hi) return false
  const x = from.x-a.x, z = from.z-a.z
  const dx = p.x-b.x-x, dz = p.z-b.z-z
  const t = clamp(-(x*dx+z*dz)/(dx*dx+dz*dz || 1),lo,hi)
  return gap(b,x+dx*t,z+dz*t) < tune.bodyRadius
}

function gap(shape,dx,dz) {
  if (!shape.cube) return Math.hypot(dx,dz)-shape.radius
  const c = Math.cos(shape.yaw), s = Math.sin(shape.yaw)
  return Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-shape.radius),
    Math.max(0,Math.abs(dx*s+dz*c)-shape.radius))
}

export function npcContacts({ walkers, hoppers }, surfaces, rules) {
  const bodies = [...walkers,...hoppers].map((npc,index) => {
    const kind = npc.path?.name ?? 'tiny'
    const body = { npc, kind, index, scale:npc.actor.scale.y,
      root:npc.actor.getObjectByName('Root'), before:{}, now:{}, nudged:false }
    sampleBody(body,body.now)
    return body
  })
  const impulse = new Vector3(), next = new Vector3(), from = new Vector3()
  const walls = surfaces.filter(s => s.depth)
  let sampled = false

  function clear(body,player) {
    const { npc, now:b } = body
    const { path, actor } = npc
    const island = path?.island ?? npc.island
    if (player.grounded && island != null && player.island !== island &&
        !path?.banks?.includes(player.island)) return false
    const y = Math.max(player.position.y,b.base)+.06
    return !walls.some(w => w.center.y>y && w.center.y-w.depth<y &&
      blocked([w],actor.position,player.position,0))
  }

  function move(player,dx,dz) {
    const p = player.position
    next.set(p.x+dx,p.y,p.z+dz)
    slide(surfaces,p,next,impulse,0,movement.footRadius)
    if (player.grounded) {
      const floor = floorBelow(surfaces,next,p.y+.04)
      if (!floor || floor.setSpringOffset || Math.abs(floor.height(next)-p.y) > .04) {
        impulse.set(0,0,0)
        return
      }
      next.y = floor.height(next)
    }
    p.copy(next)
  }

  // Recoil stays on a checked chord of the lawn. The enemy is out of
  // play until it springs back to the interrupted patrol point or pops.
  function launch(body,p) {
    const { npc, kind, now:b } = body
    const origin = npc.actor.position.clone()
    const mass = tail.mass[kind] ?? 1
    const dir = new Vector3(b.x-p.x,0,b.z-p.z).normalize()
    if (!dir.lengthSq()) dir.set(Math.sin(b.yaw),0,Math.cos(b.yaw))
    const offset = new Vector3()
    const radius = b.radius
    for (let i=1;i<=12;i++) {
      next.copy(origin).addScaledVector(dir,tail.shove*i/(12*mass))
      const floor = floorBelow(surfaces,next,origin.y+.09)
      if (!floor || floor.setSpringOffset || inset(floor,next)<radius ||
          Math.abs(floor.height(next)-origin.y)>.09 ||
          walls.some(w=>w.center.y>origin.y+.09 && w.center.y-w.depth<origin.y+b.height &&
            blocked([w],origin,next,radius))) break
      offset.subVectors(next,origin)
    }
    body.recoil = { origin, offset, age:0, mass, rotation:npc.actor.quaternion.clone(),
      axis:new Vector3(dir.z,0,-dir.x) }
  }

  function recoil(body,dt) {
    const { npc, recoil:r } = body
    const actor = npc.actor
    r.age += dt
    const t = Math.min(1,r.age/tail.flight)
    const settle = MathUtils.smoothstep(r.age,tail.flight,tail.stun)
    actor.position.copy(r.origin).addScaledVector(r.offset,(1-(1-t)**2)*(1-settle))
    actor.position.y += tail.lift*4*t*(1-t)/r.mass
    actor.quaternion.copy(r.rotation)
    // Restore the full orientation, even on defeated actors. Patrol reset
    // only animates yaw and would otherwise retain the roll on replay.
    if (settle===1) body.recoil = null
    else actor.rotateOnWorldAxis(r.axis,(npc.defeated ? t*2.35 : .55*Math.sin(t*Math.PI))/r.mass)
  }

  function strike(body,attack,p) {
    const { npc, kind } = body
    npc.cancel?.()
    npc.stunned = attack==='tail' ? tail.stun : tune.stompCooldown
    npc.defeated = --npc.hp === 0
    npc.angry = !npc.defeated && kind==='angry_dumpling_sa'
    if (attack==='tail') {
      rules.swing.struck.add(body)
      launch(body,p)
    }
    rules.strike(body,attack)
  }

  function begin(player,dt) {
    from.copy(player.position)
    sampled = true
    for (const body of bodies) {
      const npc = body.npc
      if (body.recoil) recoil(body,dt)
      npc.stunned = Math.max(0,npc.stunned-dt)
      sampleBody(body,body.before)
    }
  }

  function resolve(player,dt,respawn = false,held = false) {
    const { position:p, velocity:v } = player
    if (respawn || player.springCompression != null) {
      impulse.set(0,0,0)
      sampled = false
      return
    }
    if (!sampled) from.copy(p)
    if (impulse.lengthSq() > 1e-8) {
      const decay = Math.exp(-knockback.drag*dt)
      move(player,impulse.x*(1-decay),impulse.z*(1-decay))
      impulse.multiplyScalar(decay)
    }
    // Resolve all tops before any attack. Even another enemy's ring loses
    // to a valid landing on this tick.
    let stomp, earliest = Infinity, assist, closest = Infinity
    for (const body of bodies) {
      const { npc, before:a } = body
      if (npc.defeated || npc.stunned>0) continue
      const b = sampleBody(body,body.now)
      if (!sampled) Object.assign(a,b)
      if (!b.attack && !b.ring && npc.state!=='bound') body.nudged = false
      if (!rules || p.y>=from.y || from.y<a.top-tune.stompTolerance) continue
      const start = from.y-a.top, end = p.y-b.top
      if (end>tune.assistHeight || end>=start) continue
      const t = clamp(start/(start-end),0,1)
      const dx = MathUtils.lerp(from.x-a.x,p.x-b.x,t)
      const dz = MathUtils.lerp(from.z-a.z,p.z-b.z,t)
      const distance = Math.hypot(dx,dz)
      if (distance>b.stomp+tune.assistRange || !clear(body,player)) continue
      if (end<=0 && distance<=b.stomp && t<earliest) {
        stomp = body
        earliest = t
      } else if (end>0 && distance<closest) {
        assist = b
        closest = distance
      }
    }
    sampled = false
    if (stomp) {
      impulse.set(0,0,0)
      player.bounce(held ? tune.heldBounceHeight : tune.bounceHeight,stomp.now.top)
      strike(stomp,'stomp',p)
      return
    }
    if (rules?.swing.busy) {
      for (const body of bodies) {
        const { npc } = body
        if (npc.defeated || npc.stunned>0) continue
        if (sweepsBody(rules.swing,body,from,p,dt) && clear(body,player)) {
          strike(body,'tail',p)
        }
      }
    }
    if (assist && closest>0) {
      const correction = Math.min(.25,tune.assistSpeed*dt/closest)
      move(player,(assist.x-p.x)*correction,(assist.z-p.z)*correction)
    }

    for (const body of bodies) {
      const { npc, before:a, now:b } = body
      if (npc.defeated || npc.stunned>0) continue
      const dx = p.x-b.x, dz = p.z-b.z
      const distance = Math.hypot(dx,dz)
      const ring = b.ring && player.grounded && Math.abs(p.y-npc.actor.position.y)<.1 &&
        distance<=b.ring && player.island===npc.path.island
      const direct = b.attack && sweep(a,b,from,p)
      const overlap = movement.bodyRadius-gap(b,dx,dz)
      const touching = overlap>0 && p.y<b.top && p.y+tune.bodyHeight>b.base
      if ((!direct && !ring && !touching) || !clear(body,player)) continue
      const centered = b.cube && distance<.025
      const nx = centered ? -Math.SQRT1_2 : distance ? dx/distance : Math.sin(b.yaw)
      const nz = centered ? -Math.SQRT1_2 : distance ? dz/distance : Math.cos(b.yaw)
      if (touching) {
        move(player,nx*overlap,nz*overlap)
        const inward = Math.min(0,v.x*nx+v.z*nz)
        v.x -= inward*nx
        v.z -= inward*nz
      }
      if (body.nudged && b.cube && touching && b.attack) {
        impulse.setLength(Math.max(0,impulse.length()-overlap))
      }
      if (body.nudged || !(direct || ring)) continue
      body.nudged = true
      const state = npc.state
      if (state==='roll' || state==='bound') npc.impact()
      if (rules && !rules.hit(body,nx,nz)) continue
      const push = b.cube ? knockback.slam : state==='roll' ? knockback.puff :
        state==='bound' ? knockback.bound : knockback.slide
      impulse.set(nx,0,nz).multiplyScalar(Math.max(0,push-(touching && state!=='dive' ? overlap : 0)))
    }
  }

  function reset() {
    sampled = false
    impulse.set(0,0,0)
    for (const body of bodies) {
      const { npc, kind, scale } = body
      body.nudged = false
      if (body.recoil) {
        npc.actor.position.copy(body.recoil.origin)
        npc.actor.quaternion.copy(body.recoil.rotation)
        body.recoil = null
      }
      npc.hp = tune.stomps[kind]
      npc.stunned = 0
      npc.defeated = npc.angry = false
      npc.actor.visible = true
      npc.actor.scale.setScalar(scale)
      npc.reset?.()
      sampleBody(body,body.now)
    }
  }
  if (rules) reset()
  return Object.assign(resolve,{ bodies, begin, reset })
}

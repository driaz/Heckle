import { MathUtils, Vector3 } from 'three'
import { floorBelow, slide } from './collision.js'
import { knockback, movement, troublemakers } from './tuning.js'

// Kinematic NPCs and a mobile player. Sample after both have moved on each
// 120 Hz physics tick. Puffball and Rusty close at most .23 per tick.
export function npcContacts({ walkers, hoppers }, surfaces) {
  const bodies = [...walkers,...hoppers].map(npc => ({
    npc, root: npc.actor.getObjectByName('Root'), nudged: false,
  }))
  const impulse = new Vector3(), next = new Vector3()
  const dive = troublemakers.dive

  function move(player,dx,dz) {
    const p = player.position
    next.set(p.x+dx,p.y,p.z+dz)
    slide(surfaces,p,next,impulse,0,movement.footRadius)
    // A passive bump cannot shove a standing player off a ledge, up a
    // stair, or onto a spring. Voluntary movement still uses the controller.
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

  return (player,dt,respawn = false) => {
    if (respawn || player.springCompression != null) {
      impulse.set(0,0,0)
      return
    }
    if (impulse.lengthSq() > 1e-8) {
      const decay = Math.exp(-knockback.drag*dt)
      move(player,impulse.x*(1-decay),impulse.z*(1-decay))
      impulse.multiplyScalar(decay)
    }
    const { position:p, velocity:v } = player
    for (const body of bodies) {
      const { npc, root } = body
      const { actor, state, path, slamRadius = 0 } = npc
      const t = npc.diveTime
      if (state !== 'dive' && state !== 'slam' && !slamRadius) body.nudged = false
      const a = actor.position
      // Only the instant of ground contact counts. A direct hit on the
      // way down already delivered the impulse, even if still in the ring.
      if (slamRadius && !body.nudged && player.grounded && player.island === path.island &&
          Math.abs(p.y-a.y)<.1 && Math.hypot(p.x-a.x,p.z-a.z)<=slamRadius) {
        impulse.set(p.x-a.x,0,p.z-a.z)
        if (impulse.lengthSq()<.025**2) impulse.set(-1,0,-1)
        impulse.setLength(knockback.slam)
        body.nudged = true
      }
      if (Math.abs(p.x-a.x)>1 || Math.abs(p.z-a.z)>1) continue
      const roll = state === 'roll' || state === 'recoil'
      // Follow vertical jump keys, ignoring the rotating pivot in a roll.
      // Tiny's head leads his feet when he dives and lies low during the skid.
      const lean = t ? MathUtils.smoothstep(t,dive.launch,dive.land) *
        (1-MathUtils.smoothstep(t,dive.slide,dive.end)) : 0
      const air = MathUtils.clamp(((t || 0)-dive.launch)/(dive.land-dive.launch),0,1)
      const pivot = state === 'spin' ? path.height*.5*(1-Math.cos(root.rotation.x)) : 0
      const base = a.y + (root && !roll ? root.position.y*actor.scale.y-pivot :
        .64*troublemakers.scale*4*air*(1-air))
      const height = path?.height ?? .51-.2*lean
      const top = base+height
      if (p.y>=top || p.y+movement.bodyHeight<=base) continue
      const yaw = actor.rotation.y
      const dx = p.x-a.x-.16*lean*Math.sin(yaw), dz = p.z-a.z-.16*lean*Math.cos(yaw)
      const distance = Math.hypot(dx,dz)
      // The cube has a flat underside. Use its oriented square plus Rusty's
      // round footprint for direct contact, independently of the dust ring.
      let radius = path ? height*.5 : .165
      if (path?.name === 'grumpy_cube' && distance > 0) {
        const x = Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw))
        const z = Math.abs(dx*Math.sin(yaw)+dz*Math.cos(yaw))
        const gap = Math.hypot(Math.max(0,x-.30),Math.max(0,z-.30))
        radius = distance-gap
      }
      // Round the top and bottom so a descending player slides off the side.
      const cap = Math.min(1,(top-p.y)/.16,(p.y+movement.bodyHeight-base)/.16)
      const overlap = (radius+movement.bodyRadius)*Math.sqrt(cap*(2-cap))-distance
      if (overlap <= 0) continue
      // A centered slam has no radial normal. Eject across the open plaza.
      const centered = state === 'slam' && distance < .025
      const nx = centered ? -Math.SQRT1_2 : distance ? dx/distance : Math.sin(yaw)
      const nz = centered ? -Math.SQRT1_2 : distance ? dz/distance : Math.cos(yaw)
      move(player,nx*overlap,nz*overlap)
      const inward = Math.min(0,v.x*nx+v.z*nz)
      v.x -= inward*nx
      v.z -= inward*nz
      // Transfer momentum once per impact, without taking away steering.
      if (state === 'roll' || state === 'bound') {
        npc.impact()
        // The fast roll can travel .175 units in a tick. Count the initial
        // separation toward Puffball's shove to keep its strength consistent.
        const push = (state==='roll' ? knockback.puff : knockback.bound)-overlap
        impulse.set(nx,0,nz).multiplyScalar(push)
      } else if (state === 'slam') {
        if (!body.nudged) impulse.set(nx,0,nz).multiplyScalar(knockback.slam)
        body.nudged = true
        // Clearing the descending body is already part of the shove.
        impulse.setLength(Math.max(0,impulse.length()-overlap))
      } else if (!body.nudged && t >= dive.land-1e-8 && t < dive.slide) {
        body.nudged = true
        impulse.set(nx,0,nz).multiplyScalar(knockback.slide)
      }
    }
  }
}

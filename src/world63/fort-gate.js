import { MathUtils } from 'three'
import { group, V } from './model.js'
import { movement } from './tuning.js'
import { slamDust } from './dust.js'

export function fortGate(parent,leaves,headroom) {
  const origin = parent.position
  const dust = leaves.map(leaf=>{
    const base = group(parent,V(leaf.position.x*.74,.09,.025))
    base.scale.setScalar(.31)
    return slamDust(base,1,1.05)
  })
  let age
  function reset() {
    age = -1
    for (const leaf of leaves) leaf.rotation.y = 0
    for (const puff of dust) puff(-1)
  }
  reset()

  // Test the actual boots after the controller's slide, never the
  // speculative landing probes that run when buffering a jump.
  function update(p,dt) {
    if (age>=.55) return false
    const start = age<0
    if (start) {
      if (Math.abs(p.x-origin.x)>.48 || Math.abs(p.z-origin.z+.113)>.05+movement.bodyRadius ||
          p.y>origin.y+headroom-movement.bodyHeight || p.y<origin.y-.2) return false
      age = 0
    }
    age += dt
    for (const [i,leaf] of leaves.entries()) {
      const u = Math.min(1,age/(.29+.025*i))
      const turn = 1-(1-u)**3+.036*Math.sin(Math.PI*MathUtils.smoothstep(u,.47,1))
      leaf.rotation.y = (i===0 ? 1 : -1)*turn*Math.PI/2
      dust[i](age)
    }
    return start
  }
  function limitJump(previous,p,v) {
    const limit = origin.y+headroom-movement.bodyHeight
    if (v.y<=0 || previous.y>limit || p.y<=limit || Math.abs(p.x-origin.x)>.56 ||
        p.z>origin.z+.08 || p.z<origin.z-1.63) return
    p.y = limit
    v.y = 0
  }
  return {origin,update,reset,limitJump,get passable(){return age>=.13}}
}

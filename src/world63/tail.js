import { MathUtils } from 'three'
import { tail, movement } from './tuning.js'

const tau = 2*Math.PI
const end = tail.windup+tail.sweep
export const duration = end+tail.recovery

// Anticipate in the opposite direction, then carry the brush through a
// complete turn. The tip trails the hips until they brake at the end.
export function turnAt(time) {
  if (time<tail.windup) return -tail.windAngle*MathUtils.smoothstep(time,0,tail.windup)
  if (time>=end) return tau+tail.windAngle*(1-MathUtils.smoothstep(time,end,duration))
  const t = (time-tail.windup)/tail.sweep
  return (tau+2*tail.windAngle)*(t-.65*Math.sin(t*tau)/tau)-tail.windAngle
}

export function brushAngle(swing,time=swing.time) {
  return swing.heading+Math.PI+turnAt(time)-tail.lag
}

export function tailSwing() {
  const struck = new Set()
  let buffered = false
  const swing = {time:duration, heading:Math.PI, struck, update, cancel,
    get busy() { return this.time<duration },
    get live() { return this.time>=tail.windup && this.time<=end },
    get strength() {
      return MathUtils.smoothstep(this.time,0,tail.windup) *
        (1-MathUtils.smoothstep(this.time,end,duration))
    },
  }
  function cancel() {
    swing.time = duration
    struck.clear()
    buffered = false
  }
  function update(dt,pressed,player,cue) {
    const previous = swing.time
    swing.time = Math.min(duration,previous+dt)
    if (previous<tail.windup && swing.time>=tail.windup) cue('swish')
    if (swing.busy) {
      if (pressed && duration-swing.time<=tail.buffer) buffered = true
      return
    }
    if (previous<duration && struck.size) cue('tail-ready')
    const v = player.velocity
    if (Math.hypot(v.x,v.z)>.05) {
      const diff = Math.atan2(v.x,v.z)-swing.heading
      swing.heading += Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-movement.turnRate*dt))
    }
    if (pressed || buffered) {
      struck.clear()
      swing.time = 0
      buffered = false
      cue('tail-start')
    }
  }
  return swing
}

// Sweep a thick radial segment against the moving footprint. The analytic
// segment is independent of skinning. Subdivide long arcs to keep the tip
// spacing small compared with the narrowest contact (Tiny's skid).
export function sweepsBody(swing,body,from,to,dt) {
  const a = body.before, b = body.now
  const start = Math.max(tail.windup,swing.time-dt)
  const finish = Math.min(end,swing.time)
  if (start>finish || swing.struck.has(body)) return false
  const first = brushAngle(swing,start), last = brushAngle(swing,finish)
  const dx = to.x-b.x, dz = to.z-b.z
  const x = from.x-a.x, z = from.z-a.z
  const radius = b.radius+tail.radius
  const travel = Math.hypot(dx-x,dz-z)
  if (Math.hypot(dx,dz)>tail.reach+radius+travel) return false
  const steps = Math.max(1,Math.ceil(((last-first)*tail.reach+travel)/(tail.radius*.5)))
  for (let i=0;i<=steps;i++) {
    const u = i/steps, t = 1-(swing.time-MathUtils.lerp(start,finish,u))/dt
    const y = MathUtils.lerp(from.y,to.y,t)+tail.height
    if (MathUtils.lerp(a.base,b.base,t)>y+tail.radius || MathUtils.lerp(a.top,b.top,t)<y-tail.radius) continue
    const angle = MathUtils.lerp(first,last,u)
    const sx = Math.sin(angle), sz = Math.cos(angle)
    const rx = MathUtils.lerp(x,dx,t), rz = MathUtils.lerp(z,dz,t)
    const along = MathUtils.clamp(-rx*sx-rz*sz,tail.inner,tail.reach)
    if ((rx+sx*along)**2+(rz+sz*along)**2<=radius*radius) return true
  }
  return false
}

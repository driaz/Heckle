import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { camera as tune } from './tuning.js'
import { inset } from './collision.js'

export function followCamera(surfaces) {
  const gate = surfaces.find(s=>s.gate)?.gate
  const entry = new Vector3()
  const camera = new PerspectiveCamera(tune.fieldOfView, 1672/941, .035, 110)
  const focus = new Vector3(), back = new Vector3(), probe = new Vector3()
  let yaw = tune.initialYaw, pitch = tune.initialPitch, distance = tune.distance

  function orbit(horizontal, vertical) {
    yaw += horizontal
    pitch = MathUtils.clamp(pitch + vertical, tune.minPitch, tune.maxPitch)
  }

  function update(position, dt, snap = false) {
    const y = position.y + tune.focusHeight
    if (snap) focus.copy(position).setY(y)
    focus.x = MathUtils.damp(focus.x, position.x, tune.followRate, dt)
    focus.z = MathUtils.damp(focus.z, position.z, tune.followRate, dt)
    focus.y = MathUtils.damp(focus.y, y, tune.verticalRate, dt)
    back.set(-Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), Math.cos(yaw)*Math.cos(pitch))

    // Retract immediately when terrain would hide the player. Ease back
    // out as the view clears. No render-geometry raycasts.
    let limit = tune.distance
    for (let d = tune.minimumDistance; d < limit; d += .15) {
      probe.copy(focus).addScaledVector(back, d)
      if (surfaces.some(s => s.height(probe) > probe.y - .12 &&
          s.height(probe) - (s.depth || .18) < probe.y + .12 && inset(s,probe) >= -.12)) {
        limit = Math.max(tune.minimumDistance, d - .2)
      }
    }
    distance = snap ? limit : Math.min(limit, MathUtils.damp(distance, limit, tune.zoomOutRate, dt))
    camera.position.copy(focus).addScaledVector(back, distance)
    // Lower the sightline through the arch before the lintel can hide
    // Rusty. Keep the normal orbit controls and tracking state intact.
    if (gate) {
      const p = gate.origin
      const x = Math.abs(position.x-p.x), z = position.z-p.z
      const align = (1-MathUtils.smoothstep(x,.48,1.22)) *
        (1-MathUtils.smoothstep(z,.28,1.85))*MathUtils.smoothstep(z,-3.18,-2.05) *
        (1-MathUtils.smoothstep(position.y-p.y,.28,.92))
      if (align>0) camera.position.lerp(entry.set(p.x,p.y+1.02,p.z+2.64),align)
    }
    camera.lookAt(focus)
  }

  function resetOrbit() {
    yaw = tune.initialYaw
    pitch = tune.initialPitch
  }

  return { camera, orbit, update, resetOrbit, get yaw() { return yaw } }
}

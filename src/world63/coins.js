import { DynamicDrawUsage, Matrix4, Vector3 } from 'three'
import { tau } from './model.js'
import { movement } from './tuning.js'

// Each coin consists of several material batches. Keep their instance
// indices in sync by moving the last live coin into the vacated slot.
export function coinCounter(groups, onPickup) {
  const total = groups.reduce((sum, group) => sum + group.placements.length, 0)
  const original = groups.map(group => group.placements.slice())
  const matrix = new Matrix4()
  const scale = new Vector3()
  let count = 0, angle = 0
  for (const { batches } of groups) {
    for (const mesh of batches) {
      // Keep moving coins out of the course's cached shadow map.
      mesh.castShadow = false
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    }
  }

  function update(dt) {
    angle = (angle + dt*tau/5) % tau
    for (const { placements, batches } of groups) {
      if (!placements.length) continue
      // Both faces are baked into each material batch in coin-local space.
      for (let i = 0; i < placements.length; i++) {
        const [position, radius, yaw] = placements[i]
        matrix.makeRotationY(yaw + angle).scale(scale.setScalar(radius)).setPosition(position)
        for (const mesh of batches) mesh.setMatrixAt(i, matrix)
      }
      for (const mesh of batches) mesh.instanceMatrix.needsUpdate = true
    }
  }

  function collect(feet) {
    const before = count
    for (const { placements, batches } of groups) {
      for (let i = placements.length - 1; i >= 0; i--) {
        const [p, radius] = placements[i]
        const dy = Math.max(0, feet.y - p.y, p.y - feet.y - movement.bodyHeight)
        const dx = Math.max(0, Math.hypot(p.x-feet.x,p.z-feet.z) - movement.bodyRadius)
        if (dx*dx + dy*dy > radius*radius) continue
        const last = placements.length - 1
        placements[i] = placements[last]
        placements.pop()
        for (const mesh of batches) {
          if (i !== last) {
            mesh.getMatrixAt(last, matrix)
            mesh.setMatrixAt(i, matrix)
            mesh.instanceMatrix.needsUpdate = true
          }
          mesh.count = last
          mesh.visible = last > 0
        }
        count++
        onPickup?.(p, radius)
      }
    }
    return count !== before
  }
  function reset() {
    count = angle = 0
    groups.forEach(({ placements, batches }, i) => {
      placements.splice(0, placements.length, ...original[i])
      for (const mesh of batches) {
        mesh.count = placements.length
        mesh.visible = mesh.count > 0
      }
    })
    update(0)
  }
  return { collect, update, reset, total, get count() { return count } }
}

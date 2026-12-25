import { Matrix4 } from 'three'
import { movement } from './tuning.js'

// Each coin consists of several material batches. Keep their instance
// indices in sync by moving the last live coin into the vacated slot.
export function coinCounter(groups, onPickup) {
  const total = groups.reduce((sum, group) => sum + group.placements.length, 0)
  const matrix = new Matrix4()
  let count = 0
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
        onPickup?.()
      }
    }
    return count !== before
  }
  return { collect, total, get count() { return count } }
}

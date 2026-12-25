// Horizontal footprints in world space. Keep the authored rims, not the
// many bevelled, planted and batched triangles that eventually cover them.
import { Vector3 } from 'three'
import { movement } from './tuning.js'

export function footprint(corners, y, island = null) {
  const center = new Vector3()
  for (const p of corners) center.add(p)
  center.divideScalar(corners.length)
  center.y = y
  const edges = corners.map((a, i) => {
    const b = corners[(i + 1) % corners.length]
    let x = b.z - a.z, z = a.x - b.x
    const length = Math.hypot(x, z)
    x /= length
    z /= length
    if ((center.x - a.x) * x + (center.z - a.z) * z < 0) {
      x = -x
      z = -z
    }
    return { x, z, offset: a.x * x + a.z * z }
  })
  const footing = island === null ? 'stone' : 'grass'
  return { center, edges, island, footing, height: () => y, depth: island === null ? 0 : 1.1 }
}

export function inset(surface, p) {
  let distance = Infinity
  for (const edge of surface.edges) {
    distance = Math.min(distance, p.x * edge.x + p.z * edge.z - edge.offset)
  }
  return distance
}

export function rectangle(center, width, depth, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  const corners = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j]) => {
    const x = i * width / 2, z = j * depth / 2
    return new Vector3(center.x + c*x + s*z, center.y, center.z + c*z - s*x)
  })
  return footprint(corners, center.y)
}

export function runway(a, b, width, sag = 0) {
  const dx = b.x - a.x, dz = b.z - a.z
  const length = Math.hypot(dx, dz)
  const strip = rectangle(a.clone().lerp(b, .5), width, length, Math.atan2(dx, dz))
  strip.footing = 'wood' // Plank bridges, ramps and timber rails.
  strip.height = p => {
    const t = Math.max(0, Math.min(1, ((p.x - a.x)*dx + (p.z - a.z)*dz) / length**2))
    return a.y + (b.y - a.y)*t - 4*sag*t*(1-t)
  }
  return strip
}

export function disc(center, radius, depth, barrier) {
  const corners = Array.from({length: 16}, (_, i) => {
    const angle = Math.PI*i/8
    return new Vector3(center.x + radius*Math.cos(angle), center.y, center.z + radius*Math.sin(angle))
  })
  return { ...footprint(corners, center.y), depth, radius, barrier }
}

// Find the uppermost reachable floor, including overlaps and the player's
// small foot overhang. A sweep in Y keeps thin planks solid during a fall.
export function floorBelow(surfaces, p, ceiling, radius = 0, previousY = ceiling) {
  let floor = null, y = -Infinity
  for (const surface of surfaces) {
    if (inset(surface, p) < -radius) continue
    const h = surface.height(p)
    if (surface.barrier && h > previousY) continue
    if (h > y && h <= ceiling) {
      floor = surface
      y = h
    }
  }
  return floor
}

// Slide along the leading face of taller islands and obstacles. Only
// resolve entry, so an overlap at a stair or a hillside cannot trap us.
export function slide(surfaces, from, to, velocity, climb, radius) {
  for (const surface of surfaces) {
    if (!surface.depth) continue
    const h = surface.height(to)
    // At the switchback a tread overhangs the preceding step. Test the
    // solid backing here. The floor sweep still limits the actual step up.
    const clearance = surface.barrier || !climb ? 0 : climb + (surface.riser || 0)
    if (h <= to.y + clearance || to.y + movement.bodyHeight < h - surface.depth) continue
    // Crossing a top on the way down is a landing, including on narrow rails.
    if (from.y >= h && velocity.y <= 0) continue
    if (surface.radius && surface.barrier) {
      // A faceted approximation deflects even a square-on run into a tree.
      // Use the radial normal, and keep shoulders clear of the bark.
      const r = surface.radius + (surface.barrier === 'trunk' ? movement.bodyRadius : radius)
      const dx = to.x - surface.center.x, dz = to.z - surface.center.z
      const d = Math.hypot(dx, dz)
      if (d >= r || d === 0) continue
      const nx = dx/d, nz = dz/d
      const into = Math.min(0, velocity.x*nx + velocity.z*nz)
      to.x += nx*(r-d)
      to.z += nz*(r-d)
      velocity.x -= nx*into
      velocity.z -= nz*into
      continue
    }
    const overlap = inset(surface, to) + radius
    if (overlap <= 0 || inset(surface, from) > -radius + 1e-6) continue
    const normal = surface.edges.find(e => to.x*e.x + to.z*e.z - e.offset + radius <= overlap + 1e-7)
    to.x -= normal.x * overlap
    to.z -= normal.z * overlap
    const into = Math.max(0, velocity.x*normal.x + velocity.z*normal.z)
    velocity.x -= normal.x * into
    velocity.z -= normal.z * into
  }
}

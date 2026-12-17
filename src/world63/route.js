import { OrthographicCamera, Vector3 } from 'three'

// Playtest line in world X/Z. Jump markers name the landing, in order.
export const start = new Vector3(-17.25, 0, 30.74)
export const route = [
  [-18.1,26], [-17.78,24.13], [-16.56,21.95], [-15.18,21.91],
  [-14.5,19.76], [-14.42,18.45,'First landing'],
  [-15.67,17.43], [-16.3,16.92], [-16.25,15.65], [-15.75,15.55],
  [-15.43,12.88], [-15.9,12.45],
  [-13.15,14.42,'Orange blocks'], [-12.08,13.49],
  [-9.42,13.41,'Flag terrace'], [-7.32,13.98], [-6.8,13.2],
  [-5.15,12.38], [-1.75,12.06,'Bridge island'],
  [-1.46,11.81], [.51,9.25], [1.6,9.5], [3.95,10.36,'Plaza stairs'],
  [5.73,7.79], [7.85,5.6], [10.16,2.67], [11.57,.93], [12.49,-.14],
  [11.32,-1.37], [11.25,-2.11], [13.1,-3.2], [14.81,-4.18],
  [15.62,-5.65], [16.8,-7.7],
]

// Clip each leg of the test line against every convex footprint. Union
// the covered intervals to measure clear air, without foot forgiveness.
export function gaps(surfaces) {
  const result = []
  let a = start
  for (const [x,z,label] of route) {
    const b = new Vector3(x,0,z)
    const dir = b.clone().sub(a).normalize()
    const distance = a.distanceTo(b)
    const intervals = []
    for (const surface of surfaces) {
      let lo = 0, hi = distance
      for (const edge of surface.edges) {
        const slope = edge.x*dir.x + edge.z*dir.z
        const offset = edge.offset - edge.x*a.x - edge.z*a.z
        if (slope > 0) lo = Math.max(lo, offset/slope)
        else if (slope < 0) hi = Math.min(hi, offset/slope)
        else if (offset > 0) hi = -1
      }
      if (hi > lo) intervals.push([lo,hi])
    }
    let end = 0
    for (const [lo,hi] of intervals.sort((u,v) => u[0] - v[0])) {
      if (lo - end > 1e-6) result.push({
        label, width: lo - end, point: a.clone().addScaledVector(dir, (lo+end)/2),
      })
      end = Math.max(end, hi)
    }
    a = b
  }
  return result
}

// The guide and the dev capture use the same projection, so the live
// position marker tracks the photographed route at any window size.
export function mapCamera() {
  const angle = .43, c = Math.cos(angle), s = Math.sin(angle)
  const halfW = 2176/(2*33.7), halfH = 1410/(2*33.7)
  const camera = new OrthographicCamera(-halfW,halfW,halfH,-halfH,.1,110)
  const focus = new Vector3(-4*c+4*s,0,4*s+4*c)
  camera.position.copy(focus).setY(55)
  camera.up.set(-s,0,-c)
  camera.lookAt(focus)
  camera.updateMatrixWorld()
  return camera
}

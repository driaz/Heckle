import * as T from 'three'
import { ground, mesh } from './model.js'
import { surface } from './surfaces.js'

const paths = [
  [[366, 891], [431, 847], [392, 787], [356, 736], [388, 680], [487, 625], [592, 597]],
  [[654, 512], [701, 483], [645, 456], [542, 445]],
  [[490, 393], [521, 379], [566, 366]],
  [[582, 240], [550, 228], [485, 224]],
  [[895, 460], [939, 465]],
  [],
  [[1168, 495], [1227, 492], [1259, 477]],
  [[1501, 577], [1565, 588]],
  [[978, 312], [1063, 310], [1175, 322], [1275, 309]],
  [[978, 312], [1063, 310], [1175, 322], [1275, 309]],
  [[1175, 322], [1275, 309], [1324, 288]],
  [[1275, 309], [1324, 288]],
  [[1280,272], [1347,279], [1379,263], [1407,252]],
  [], [], [[654, 512], [701, 483], [645, 456]],
  [], [], [], [], [[1280,272],[1347,279],[1379,263]],
]
const lawn = surface('turf')
export function meadow(scene, index, point, width, depth, y, flora) {
  const path = (paths[index] || []).map(([u, v]) => ground(u, v, y))
  const radius = [0.59, 0.51, 0.43, 0.39][index] || 0.41
  const sections = path.slice(1).map((end, i) => new T.Line3(path[i], end))
  const nearPath = q => Math.min(10, ...sections.map(s => s.closestPointToPoint(q, true, new T.Vector3()).distanceTo(q))) - radius
  flora.scatter(point, width*depth, nearPath, index)
  const geo = new T.PlaneGeometry(1, 1, Math.ceil(width * 12), Math.ceil(depth * 12))
  const pos = geo.attributes.position
  // A small grade avoids coplanar faces where the upper lawns overlap.
  const grade = {9:.015,10:.029,11:.041,15:.017,16:.017,20:.013}[index] || 0
  const dist = []
  for (let i = 0; i < pos.count; ++i) {
    const u = pos.getX(i) * (1 - 0.16 / width) + 0.5
    const v = 0.5 - pos.getY(i) * (1 - 0.16 / depth)
    const q = point(u, v)
    const edge = Math.min(u*width,(1-u)*width,v*depth,(1-v)*depth)
    const fade = T.MathUtils.smoothstep(edge, .081, .214)
    const undulation = .012*Math.sin(q.x*6)*Math.cos(q.z*9) + .008*Math.cos(q.z*14+q.x*11)
    dist.push(nearPath(q) + .83*(1 - T.MathUtils.smoothstep(edge,.08,.32)))
    pos.setXYZ(i, q.x, y - .028 + (.071+grade)*fade + undulation, q.z)
  }
  geo.setAttribute('trail', new T.Float32BufferAttribute(dist, 1))
  geo.computeVertexNormals()
  mesh(scene, geo, lawn)
}

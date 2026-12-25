import { footprint } from './collision.js'
import * as T from 'three'
import { ground as originalGround, mesh } from './model.js'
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
export function meadow(scene, index, point, width, depth, y, flora, ground=originalGround, route=paths[index] || [], pathWidth) {
  // Adjacent lawns can share several branches through a junction.
  const pathsHere = Array.isArray(route[0]?.[0]) ? route : [route]
  const sections = pathsHere.flatMap(branch => {
    const knots = branch.map(([u,v]) => ground(u,v,y))
    const path = knots.length > 2 ? new T.CatmullRomCurve3(knots).getPoints(knots.length*4) : knots
    return path.slice(1).map((end,i) => new T.Line3(path[i],end))
  })
  const radius = pathWidth || [0.605, 0.51, 0.43, 0.39][index] || 0.41
  const nearest = new T.Vector3()
  const nearPath = q => {
    let d = 100
    for (const section of sections) {
      d = Math.min(d,section.closestPointToPoint(q,true,nearest).distanceToSquared(q))
    }
    return Math.sqrt(d)-radius
  }
  const geo = new T.PlaneGeometry(1, 1, Math.ceil(width * 8), Math.ceil(depth * 8))
  const pos = geo.attributes.position
  // A small grade avoids coplanar faces where the upper lawns overlap.
  const grade = {9:.015,10:.029,11:.041,15:.017,16:.017,20:.013}[index] || 0
  const undulation = q => .009*Math.sin(q.x*6)*Math.cos(q.z*9) + .006*Math.cos(q.z*14+q.x*11)
  const height = q => y + .043 + grade + undulation(q)
  if (scene.userData.surfaces) {
    const lawn = footprint([point(0,0), point(0,1), point(1,1), point(1,0)], y + .043 + grade, index)
    lawn.grassHeight = height
    scene.userData.surfaces.push(lawn)
  }
  flora.scatter(point, width*depth, nearPath, index, height)
  const dist = []
  for (let i = 0; i < pos.count; ++i) {
    const u = pos.getX(i) * (1 - 0.16 / width) + 0.5
    const v = 0.5 - pos.getY(i) * (1 - 0.16 / depth)
    const q = point(u, v)
    const edge = Math.min(u*width,(1-u)*width,v*depth,(1-v)*depth)
    const fade = T.MathUtils.smoothstep(edge, .081, .214)
    // A path crossing overlapping lawns must not acquire a grass
    // stripe at the internal edge of either patch.
    const verge = pathsHere.length>1 ? 0 : .83*(1 - T.MathUtils.smoothstep(edge,.08,.32))
    dist.push(nearPath(q) + verge)
    pos.setXYZ(i, q.x, height(q) - (.071+grade)*(1-fade), q.z)
  }
  geo.setAttribute('trail', new T.Float32BufferAttribute(dist, 1))
  geo.computeVertexNormals()
  mesh(scene, geo, lawn)
}

import * as T from 'three'
import { surface } from './surfaces.js'
import { planting } from './flora.js'
import { meadow } from './trails.js'
import { ground, V, mesh, randomStream, box } from './model.js'

const rock = [0xa36c3d, 0xb2783e, 0x8a542d, 0xaf702f, 0xb97d42, 0xa96634, 0x995d33]
const turf = [0x87a829, 0x99b733, 0x90ae28, 0x829c20, 0x92ab28]
const limestone = [0xcfc1a0, 0xc7ba9f, 0xa58e71, 0xcdc1a4]
const clamp = T.MathUtils.clamp
const mix = T.MathUtils.lerp

// Distribute vertices around the bevel as well as over the broad faces.
// A coherent warp keeps both sides of every shared edge together.
function block(parent, point, bounds, height, thick, grass, rng) {
  const [u0, u1, v0, v1] = bounds
  const w = point(u0, v0).distanceTo(point(u1, v0))
  const d = point(u0, v0).distanceTo(point(u0, v1))
  const r = Math.min(rng(0.065, 0.115), w * 0.26, d * 0.26, thick * 0.29)
  const geo = new T.BoxGeometry(1, 1, 1, 8, 6, 8)
  const p = geo.attributes.position
  const phase = rng(0, 30)
  const color = new T.Color((grass ? turf : rock)[Math.floor(rng(0, grass ? turf.length : rock.length))])
  const colors = [], seams = []
  const curve = t => Math.sin(t * Math.PI) * 0.5
  const inner = (x, size) => clamp(x, r - size / 2, size / 2 - r)
  for (let i = 0; i < p.count; ++i) {
    const x = curve(p.getX(i)) * w, y = curve(p.getY(i)) * thick, z = curve(p.getZ(i)) * d
    const center = V(inner(x, w), inner(y, thick), inner(z, d))
    const q = V(x, y, z).sub(center).setLength(r).add(center)
    const a = q.x / w + 0.5, b = q.z / d + 0.5
    const pos = point(mix(u0, u1, a), mix(v0, v1, b))
    const n = Math.sin(pos.x * 6 + phase) * Math.sin(pos.z * 7 + 2 * q.y) + 0.4 * Math.cos(pos.z * 11 - pos.x * 10)
    const f = 0.5 + q.y / thick
    pos.x += 0.027 * Math.cos(phase + pos.z * 5 + q.y * 7)
    pos.z += 0.027 * Math.sin(phase + pos.x * 6 + q.y * 8)
    pos.y = height + q.y - thick / 2 + (grass ? 0.02 + 0.064 * (1 - f) : 0.037) * n
    p.setXYZ(i, pos.x, pos.y, pos.z)
    if (!grass) {
      // Measure across each wall independently. A seed per block staggers
      // the hairline fractures and occasional split courses.
      const side = i < (8+1)*(6+1)*2
      seams.push(side ? b : a, f, phase)
    }
    const shade = (grass ? 0.54 + 0.46 * f : 0.85 + 0.15 * f) + n * 0.075
    colors.push(color.r * shade, color.g * shade, color.b * shade)
  }
  if (!grass) geo.setAttribute('seam', new T.Float32BufferAttribute(seams, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  mesh(parent, geo, grass ? sod : stone)
}

const sod = surface('sod')
const stone = surface('rock')

// Each set of four corners gives one terrace, in order around its rim.
// The last entries describe how far each masonry course retreats from the rim.
const terraces = [
  [0, [[20, 621], [276, 1002], [871, 702], [488, 525]], 0.47, [1, 1, 1, 0.98, 0.97, 0.94, 0.88, 0.73]],
  [0.84, [[451, 445], [530, 489], [815, 473], [662, 415]], 0.42, [1, 1, 1, 1, 0.97, 0.92, 0.81]],
  [1.52, [[373, 377], [475, 394], [629, 365], [545, 339]], 0.38, [1, 1, 1, 1, 1, 1, 0.96, 0.89]],
  [2.99, [[336, 224], [426, 255], [698, 227], [554, 208]], 0.48, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.94, 0.84]],
  [0.935, [[832, 455], [923, 487], [1017, 465], [919, 440]], 0.335, [1, 0.91, 0.64]],
  [-1.55, [[901, 700], [1189, 871], [1389, 783], [1063, 642]], 0.49, [1, 0.97, 0.93, 0.81, 0.68, 0.48]],
  [0.18, [[1046, 483], [1214, 543], [1358, 493], [1186, 466]], 0.415, [1, 0.95, 0.76, 0.51]],
  [-1.95, [[1413, 575], [1559, 622], [1647, 587], [1505, 553]], 0.48, [1, 0.88, 0.67, 0.42]],
  [1.94, [[902, 307], [1048, 342], [1224, 306], [1077, 281]], 0.407, [1, 0.94, 0.78]],
  [1.94, [[1041, 316], [1172, 351], [1328, 313], [1194, 284]], 0.413, [1, 0.93, 0.72]],
  [1.94, [[1068, 281], [1258, 308], [1456, 279], [1230, 253]], 0.48, [1, 0.97, 0.87]],
  [1.94, [[1230, 280], [1490, 321], [1592, 292], [1336, 260]], 0.49, [1, 0.96, 0.88, 0.72]],
  [2.48, [[1074, 244], [1329, 276], [1480, 254], [1231, 223]], 0.43, [1, 1, 0.95]],
  [3.68, [[1229, 166], [1350, 177], [1421, 166], [1296, 157]], 0.46, [1, 1, 1, 1]],
  [2.99, [[1320, 220], [1403, 231], [1443, 218], [1366, 209]], 0.38, [1, 1, 0.87]],
  [0.84, [[649, 481], [698, 522], [815, 474], [754, 448]], 0.427, [1, 1, 1, 1, .98, .9, .8]],
  [1.52, [[407, 374], [494, 399], [627, 374], [570, 358]], .38, [1, 1, 1, 1, 1, 1, .96, .87]],
  [1.99, [[591, 336], [618, 346], [659, 333], [636, 324]], .389, [1, 1, 1, 1, .98, .94]],
  [2.46, [[603, 300], [620, 309], [663, 299], [649, 288]], .38, [1, 1, 1, 1, .96]],
  [2.31, [[1359, 258], [1422, 272], [1461, 260], [1418, 250]], .38, [1, 1]],
  [2.48, [[1259, 276], [1398, 290], [1433, 273], [1300, 260]], .38, [1, 1, .96]],
]

export function terrain(scene) {
  const rng = randomStream(553)
  const flora = planting(scene)
  for (const [index, [y, corners, step, courses]] of terraces.entries()) {
    const [a, b, c, d] = corners.map(([x, z]) => ground(x, z, y))
    const width = (a.distanceTo(d) + b.distanceTo(c)) / 2
    const depth = (a.distanceTo(b) + d.distanceTo(c)) / 2
    const point = (u, v) => a.clone().lerp(b, v).lerp(d.clone().lerp(c, v), u)
    meadow(scene, index, point, width, depth, y, flora)
    flora.rim(point, index, step)
    let top = y
    for (let layer = -1; layer < courses.length; ++layer) {
      const grass = layer < 0
      const size = grass ? 1.015 : courses[layer] * 0.996
      const unit = grass ? 0.65 : 1.08
      const cuts = length => {
        const count = Math.max(1, Math.round(length * size / unit))
        return Array.from({ length: count + 1 }, (_, i) =>
          0.5 + size * ((i + (i && i < count ? rng(-0.25, 0.25) : 0)) / count - 0.5))
      }
      const us = cuts(width), vs = cuts(depth)
      for (let j = 1; j < vs.length; ++j) {
        for (let i = 1; i < us.length; ++i) {
          if (!grass && layer < courses.length - 1 && j > 1 && i > 1 && i < us.length - 1 && j < vs.length - 1) continue
          const pad = grass ? 0.022 : 0.012
          block(scene, point, [us[i-1] - pad / width, us[i] + pad / width, vs[j-1] - pad / depth, vs[j] + pad / depth],
            top + rng(-0.018, 0.018), step + 0.035, grass, rng)
        }
      }
      top -= step
    }
  }

  flora.finish()
  const slabs = limestone.map(color => surface('slab',color))
  const tile = (pos, width, height, depth, yaw, shade) => {
    const slab = box(scene, pos, width, height, depth, slabs[shade], 0.046)
    slab.rotation.y = yaw + rng(-0.033,0.033)
    const p = slab.geometry.attributes.position
    for (let i=0;i<p.count;i++) {
      const offset = Math.sin(p.getX(i)*18 + p.getY(i)*13 + p.getZ(i)*10)
      p.setXYZ(i,p.getX(i)+.008*offset,p.getY(i)+.009*offset,p.getZ(i)+.013*offset)
    }
    return slab
  }
  tile(ground(342,832,.018), .768, .152, .62, .552, 0)
  tile(ground(644,780,.007), .482, .098, .41, -.64, 2)
  tile(ground(498,379,1.56), .604, .115, .432, -.455, 1)
  tile(ground(532,368,1.576), .662, .114, .466, -.455, 3)
  const flight = (start, end, n, width, yaw) => {
    const a = ground(...start), b = ground(...end)
    const stride = b.clone().sub(a).multiplyScalar(1 / n)
    const length = Math.hypot(stride.x, stride.z)
    for (let i = 0; i < n; i++) {
      const pos = a.clone().addScaledVector(stride, i + 0.5)
      pos.y += 0.004
      const split = i%3 === 0 || n===4
      const offset = V(Math.cos(yaw),0,-Math.sin(yaw))
      if (split) {
        const cut = i%2 ? .57 : .404
        tile(pos.clone().addScaledVector(offset,(cut-1)*width/2), width*cut, stride.y+.093, length+.15, yaw, i%4)
        tile(pos.clone().addScaledVector(offset,cut*width/2), width*(1-cut), stride.y+.082, length+.16, yaw, (i+1)%4)
      } else {
        tile(pos,width,stride.y+.085,length+.16,yaw,i%4)
      }
      const under = pos.clone()
      under.y -= 0.58 + stride.y / 2
      box(scene, under, width * 0.96, 1.16, length + 0.12, rock[i % 4], 0.055).rotation.y = yaw
    }
  }
  flight([600, 624, 0], [655, 506, 0.89], 4, 1.22, -0.759)
  flight([560, 448, 0.84], [506, 382, 1.56], 3, 0.92, 0.53)
  flight([560, 370, 1.52], [596, 239, 3.04], 6, .9, -0.62)
  flight([1247, 324, 1.94], [1285, 273, 2.55], 3, 0.91, -0.66)
}

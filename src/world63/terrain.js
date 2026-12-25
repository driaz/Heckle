import { rectangle, footprint } from './collision.js'
import * as T from 'three'
import { surface } from './surfaces.js'
import { planting } from './flora.js'
import { meadow } from './trails.js'
import { ground as originalGround, V, mesh, randomStream, box } from './model.js'

const rock = [0xa36c3d, 0xb2783e, 0x8a542d, 0xaf702f, 0xb97d42, 0xa96634, 0x995d33]
const turf = [0x87a829, 0x99b733, 0x90ae28, 0x829c20, 0x92ab28]
const limestone = [0xcfc1a0, 0xb3a48c, 0x9f8766, 0xc5b89c]
const clamp = T.MathUtils.clamp
const mix = T.MathUtils.lerp

// Distribute vertices around the bevel as well as over the broad faces.
// A coherent warp keeps both sides of every shared edge together.
export function block(parent, point, bounds, height, thick, grass, rng, taper, course, layers, lean) {
  const [u0, u1, v0, v1] = bounds
  const w = point(u0, v0).distanceTo(point(u1, v0))
  const d = point(u0, v0).distanceTo(point(u0, v1))
  const foot = course === layers-1
  const r = Math.min(rng(.076,.123) * (foot ? 1.8 : 1), w*.29, d*.29, thick*(foot ? .45 : .29))
  const across = grass ? 4 : 3
  const vertical = 3
  const geo = new T.BoxGeometry(1, 1, 1, across, vertical, across)
  const p = geo.attributes.position
  const phase = rng(0, 30)
  const color = new T.Color((grass ? turf : rock)[Math.floor(rng(0, grass ? turf.length : rock.length))])
  const colors = [], seams = []
  const corners = new Map()
  // Concentrate one ring of samples on either side of the chamfer.
  const curve = (t, size, count) => {
    const i = (.5 - Math.abs(t)) * count
    if (Math.abs(t) < .001) return 0
    const inset = i < .5 ? 0 : .833*r
    return Math.sign(t) * (size/2-inset)
  }
  const inner = (x, size) => clamp(x, r - size / 2, size / 2 - r)
  for (let i = 0; i < p.count; ++i) {
    // BoxGeometry splits the normal at every face boundary. Keep the
    // face-specific rock coordinates, but smooth the shared bevel normals.
    const ix = Math.round((p.getX(i)+.5)*across)
    const iy = Math.round((p.getY(i)+.5)*vertical)
    const iz = Math.round((p.getZ(i)+.5)*across)
    const key = (ix*(vertical+1)+iy)*(across+1)+iz
    if (!corners.has(key)) corners.set(key, [])
    corners.get(key).push(i)
    const x = curve(p.getX(i), w, across)
    const y = curve(p.getY(i), thick, vertical)
    const z = curve(p.getZ(i), d, across)
    const center = V(inner(x, w), inner(y, thick), inner(z, d))
    const q = V(x, y, z).sub(center).setLength(r).add(center)
    const a = q.x / w + 0.5, b = q.z / d + 0.5
    const f = 0.5 + q.y / thick
    // Shared top and bottom footprints let the walls lean in without
    // creating a shelf as wide as the setback between two brick courses.
    const scale = mix(taper, 1, f)
    const u = (mix(u0, u1, a) - .5) * scale
    const v = (mix(v0, v1, b) - .5) * scale
    // Ease the projecting corners into an oval near the bottom. Use
    // the same falloff across joints so adjacent courses stay flush.
    const depth = (course + 1 - f) / layers
    const round = .144 * T.MathUtils.smoothstep(depth,.38,1)
    // A projecting buttress can taper towards its front corner. Interpolate
    // the translation within each course so its edges meet the next one.
    const offset = lean ? lean.amount * (1-lean.radius*scale) : 0
    const pos = point(.5 + u*(1-round*(2*v)**4) - offset, .5 + v*(1-round*(2*u)**4) + offset)
    const n = Math.sin(pos.x * 6 + phase) * Math.sin(pos.z * 7 + 2 * q.y) + 0.4 * Math.cos(pos.z * 11 - pos.x * 10)
    pos.x += 0.027 * Math.cos(phase + pos.z * 5 + q.y * 7)
    pos.z += 0.027 * Math.sin(phase + pos.x * 6 + q.y * 8)
    pos.y = height + q.y - thick / 2 + (grass ? 0.02 + 0.064 * (1 - f) : 0.037) * n
    if (foot) pos.y += (1-f) * (.044*Math.sin(phase+3*pos.x) + .034*Math.cos(4*pos.z))
    p.setXYZ(i, pos.x, pos.y, pos.z)
    if (!grass) {
      // Measure across each wall independently. A seed per block staggers
      // the hairline fractures and occasional split courses.
      const side = i < (across+1)*(vertical+1)*2
      seams.push(side ? b : a, f, phase, depth)
    }
    const shade = (grass ? 0.54 + 0.46 * f : 0.85 + 0.15 * f) + n * 0.075
    colors.push(color.r * shade, color.g * shade, color.b * shade)
  }
  if (!grass) geo.setAttribute('seam', new T.Float32BufferAttribute(seams, 4))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const normals = geo.attributes.normal
  const mean = V(0,0,0), sample = V(0,0,0)
  for (const ids of corners.values()) {
    if (ids.length === 1) continue
    mean.set(0,0,0)
    for (const id of ids) mean.add(sample.fromBufferAttribute(normals,id))
    mean.normalize()
    for (const id of ids) normals.setXYZ(id,mean.x,mean.y,mean.z)
  }
  mesh(parent, geo, grass ? sod : stone)
}

const sod = surface('sod')
const stone = surface('rock')

// Each set of four corners gives one terrace, in order around its rim.
// The width profile runs from the grass line to the foot. Each pair of
// successive radii describes the sloped sides of one masonry course.
const terraces = [
  [0, [[20, 621], [276, 1002], [871, 702], [488, 525]], 0.47, [1, 1, 1, 0.98, 0.97, 0.94, 0.88, 0.73, 0.73]],
  [0.84, [[451, 445], [530, 489], [815, 473], [662, 415]], 0.42, [1, 1, 1, 1, 0.97, 0.92, 0.81, 0.81]],
  [1.52, [[373, 377], [475, 394], [629, 365], [545, 339]], 0.38, [1, 1, 1, 1, 1, 1, 0.96, 0.89, 0.89]],
  [2.99, [[336, 224], [426, 255], [698, 227], [554, 208]], 0.48, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.94, 0.84, 0.84]],
  [0.935, [[832, 455], [923, 487], [1017, 465], [919, 440]], 0.324, [1, .967, .861, .625]],
  [-1.55, [[901, 700], [1189, 871], [1389, 783], [1063, 642]], 0.49, [1, .97, .93, .86, .75, .64, .49]],
  [0.18, [[1046, 483], [1214, 543], [1358, 493], [1186, 466]], 0.399, [1, .978, .919, .781, .546]],
  [-1.95, [[1413, 575], [1559, 622], [1647, 587], [1505, 553]], 0.429, [1, .972, .871, .688, .493]],
  [1.94, [[902, 307], [1048, 342], [1224, 306], [1077, 281]], 0.407, [1, .986, .946, .798]],
  [1.94, [[1041, 316], [1172, 351], [1328, 313], [1194, 284]], 0.413, [1, .989, .929, .742]],
  [1.94, [[1068, 281], [1258, 308], [1456, 279], [1230, 253]], 0.48, [1, .996, .944, .881]],
  [1.94, [[1230, 280], [1490, 321], [1592, 292], [1336, 260]], 0.49, [1, .978, .921, .865, .754]],
  [2.48, [[1074, 244], [1329, 276], [1480, 254], [1231, 223]], 0.43, [1, 1, 0.95, 0.95]],
  [3.68, [[1229, 166], [1350, 177], [1421, 166], [1296, 157]], 0.46, [1, 1, 1, 1, 1]],
  [2.99, [[1320, 220], [1403, 231], [1443, 218], [1366, 209]], 0.38, [1, 1, 0.87, 0.87]],
  [0.84, [[649, 481], [698, 522], [815, 474], [754, 448]], 0.427, [1, 1, 1, 1, .98, .9, .8, .8]],
  [1.52, [[407, 374], [494, 399], [627, 374], [570, 358]], .38, [1, 1, 1, 1, 1, 1, .96, .87, .87]],
  [1.99, [[591, 336], [618, 346], [659, 333], [636, 324]], .389, [1, 1, 1, 1, .98, .94, .94]],
  [2.46, [[603, 300], [620, 309], [663, 299], [649, 288]], .38, [1, 1, 1, 1, .96, .96]],
  [2.31, [[1359, 258], [1422, 272], [1461, 260], [1418, 250]], .38, [1, 1, 1]],
  [2.48, [[1259, 276], [1398, 290], [1433, 273], [1300, 260]], .38, [1, 1, .96, .96]],
]

// Corners run left, near, right, far. The continuous cap and the
// block courses share the same bilinear footprint at the grass line.
export function terrace(scene, flora, rng, ground, index, spec) {
  const { y,corners,step,profile,path,radius,vines } = spec
  const [a, b, c, d] = corners.map(([x, z]) => ground(x, z, y))
  const width = (a.distanceTo(d) + b.distanceTo(c)) / 2
  const depth = (a.distanceTo(b) + d.distanceTo(c)) / 2
  const point = (u, v) => a.clone().lerp(b, v).lerp(d.clone().lerp(c, v), u)
  meadow(scene, index, point, width, depth, y, flora, ground, path, radius)
  flora.rim(point, index, step, vines)
  let top = y
  for (let layer = -1; layer < profile.length-1; ++layer) {
    const grass = layer < 0
    const size = grass ? 1.015 : profile[layer] * 0.996
    const taper = grass ? 1 : profile[layer+1] / profile[layer]
    const lean = !grass && spec.lean && { amount: spec.lean, radius: profile[layer] }
    const unit = grass ? 0.65 : 1.08
    const cuts = length => {
      const count = Math.max(1, Math.round(length * size / unit))
      return Array.from({ length: count + 1 }, (_, i) =>
        0.5 + size * ((i + (i && i < count ? rng(-0.25, 0.25) : 0)) / count - 0.5))
    }
    const us = cuts(width), vs = cuts(depth)
    for (let j = 1; j < vs.length; ++j) {
      for (let i = 1; i < us.length; ++i) {
        // The continuous meadow caps the hollow rim. Only the lowest
        // course needs an interior to close the underside.
        if (layer < profile.length - 2 && j > 1 && i > 1 && i < us.length - 1 && j < vs.length - 1) continue
        const pad = grass ? 0.022 : 0.018
        block(scene, point, [us[i-1] - pad / width, us[i] + pad / width, vs[j-1] - pad / depth, vs[j] + pad / depth],
          top + rng(-0.018, 0.018), step + 0.035, grass, rng, taper, layer, profile.length-1, lean)
      }
    }
    top -= step
  }
}

// The lower edges that were below the B crop now taper into view.
const wideProfiles = {
  0: [1,1,.997,.992,.988,.976,.958,.932,.889,.817,.704,.558,.367,.219],
  5: [1,.957,.867,.692,.466,.245],
  7: [1,.931,.761,.439],
}

// Extend the high shelf under the fir's roots in the shallower wide view.
const wideCorners = {
  12: [[1010,241],[1329,284],[1480,254],[1231,204]],
}

export function terrain(scene, ground=originalGround) {
  const rng = randomStream(553)
  const flora = planting(scene,ground)
  const wide = ground !== originalGround
  for (const [index, [y, corners, step, original]] of terraces.entries()) {
    const profile = wide ? wideProfiles[index] ?? original : original
    const footprint = wide ? wideCorners[index] ?? corners : corners
    terrace(scene,flora,rng,ground,index,{ y,corners:footprint,step,profile })
  }

  const slabs = limestone.map(color => surface('slab',color))
  const tile = (pos, width, height, depth, yaw, shade, riser = 0) => {
    const slab = box(scene, pos, width, height, depth, slabs[shade], 0.046)
    slab.rotation.y = yaw + rng(-0.033,0.033)
    scene.userData.surfaces?.push({
      ...rectangle(pos.clone().setY(pos.y + height/2), width, depth, slab.rotation.y),
      depth: height + (riser ? 1.1 : 0), riser,
    })
    const p = slab.geometry.attributes.position
    for (let i=0;i<p.count;i++) {
      const offset = Math.sin(p.getX(i)*18 + p.getY(i)*13 + p.getZ(i)*10)
      p.setXYZ(i,p.getX(i)+.008*offset,p.getY(i)+.009*offset,p.getZ(i)+.013*offset)
    }
    return slab
  }
  if (wide) tile(ground(364,814,.018),1.035,.165,.872,.625,0)
  else tile(ground(342,832,.018),.768,.152,.62,.552,0)
  tile(ground(644,780,.007), .482, .098, .41, -.64, 2)
  tile(ground(498,379,1.56), .604, .115, .432, -.455, 1)
  tile(ground(532,368,1.576), .662, .114, .466, -.455, 3)
  // Each row gives the left and right ends of the tread, a joint (if
  // split) and the widths of the turf shoulders that lap over its ends.
  const flight = (start, end, yaw, steps) => {
    const a = ground(...start), b = ground(...end)
    const stride = b.clone().sub(a).divideScalar(steps.length)
    const right = V(Math.cos(yaw),0,-Math.sin(yaw))
    const front = V(-right.z,0,right.x)
    const depth = -stride.dot(front) + .16
    for (const [i,[left,rightEnd,joint,west,east]] of steps.entries()) {
      const pos = a.clone().addScaledVector(stride,i+.5)
      const at = (x,z=0) => pos.clone().addScaledVector(right,x).addScaledVector(front,z)
      const tread = (lo,hi,shade) => {
        const center = at((lo+hi)/2,rng(-.025,.025))
        center.y += rng(-.026,.008) + .021
        tile(center,hi-lo,stride.y+.026,depth+rng(-.04,.042),yaw,shade,stride.y)
      }
      if (joint == null) tread(left,rightEnd,(i+1)%4)
      else {
        tread(left,joint,i%3)
        tread(joint,rightEnd,(i+2)%4)
      }
      const under = at((left+rightEnd)/2)
      under.y -= .52 + stride.y/2
      box(scene,under,rightEnd-left-.04,1.16,depth-.036,rock[i%4],.055).rotation.y = yaw

      // Wrap a low bank around the step. Its stone base runs down into
      // the terrace, and its grassy lip covers the end of the paving.
      const bank = (edge,side,width) => {
        const top = pos.y + stride.y/2 + rng(-.052,.064)
        const lap = rng(.086,.173)
        const length = depth*rng(.89,1.27)
        const point = (u,v) => {
          const p = at(edge+side*(width*.5-lap)+(u-.5)*width,(v-.49)*length)
          p.y = top
          return p
        }
        block(scene,point,[0,1,0,1],top-.29,.87,false,rng,.95,0,3)
        block(scene,point,[0,1,0,1],top,.326,true,rng,1,-1,3)
        scene.userData.surfaces?.push({
          ...footprint([point(0,0), point(0,1), point(1,1), point(1,0)], top), depth: 1.16, footing: 'grass',
        })
        flora.bank(point,terraces.length+i*2+(side>0 ? 1 : 0))
      }
      if (west) bank(left,-1,west)
      if (east) bank(rightEnd,1,east)
    }
  }
  flight([600,624,0],[655,506,.84],-.759,[
    [-.67,.535,-.05,.28],
    [-.571,.54,.031,.33],
    [-.565,.478,-.123,.4,.31],
    [-.51,.376,.02,.38,.62],
  ])
  flight([560,448,.84],[514,392,1.582],.53,[
    [-.426,.42,null,.31],
    [-.46,.405,-.048,.337,.33],
    [-.35,.49,null,.41],
  ])
  flight([560,370,1.52],[596,239,2.99],-.62,[
    [-.48,.396,-.02,.31,.52],
    [-.337,.406,null,.338],
    [-.4,.327,-.141,.242,.674],
    [-.265,.581,.12,.54],
    [-.31,.454,null,.344,.364],
    [-.458,.375,.028,.36,.49],
  ])
  flight([1247,324,1.94],[1284,273,2.539],-.66,[
    [-.48,.42,-.01,.36],
    [-.44,.43,null,.452],
    [-.51,.45,.09,.42],
  ])
  // Only the exposed corners of the stones show on the far shelf.
  tile(ground(1416,255,2.561),.65,.412,.6,-.49,2)
  tile(ground(1410,233,2.873),.53,.371,.47,-.49,1)
  flora.finish()
}

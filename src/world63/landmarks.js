import { disc, rectangle, runway } from './collision.js'
import { repeat } from './batch.js'
import * as T from 'three'
import { V, tau, box, group, mesh, rod, ground, paint } from './model.js'
import { surface } from './surfaces.js'

// Broad sky and ground reflections, and two bright strips of sky in the
// glossy bevels. These stay in world space for the inspection cameras.
function enamel(color, roughness, shine, metal = false) {
  const mat = new T.MeshStandardMaterial({ color, roughness })
  mat.customProgramCacheKey = () => 'enamel'
  mat.onBeforeCompile = program => {
    program.uniforms.shine = { value: shine }
    program.uniforms.mirror = { value: metal ? 1 : 0 }
    program.fragmentShader = 'uniform float shine, mirror;\n' + program.fragmentShader.replace(
      '#include <opaque_fragment>', `
        vec3 r = inverseTransformDirection(reflect(-(isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition)),normal),viewMatrix);
        float horizon = smoothstep(-.18,.18,r.y);
        float strip = smoothstep(.94,.995, dot(r,normalize(vec3(.8, .52,-.1))))
          + smoothstep(.972, .996, dot(r,normalize(vec3(-.54,.51,-.7))));
        float rim = pow(1.-max(0.,dot(normal,(isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition)))),3.);
        outgoingLight += shine*(diffuseColor.rgb*(.34+.34*horizon)
          + vec3(1.,.95,.84)*strip*1.7 + vec3(.14,.23,.29)*rim);
        vec3 n = inverseTransformDirection(normal,viewMatrix);
        vec3 v = inverseTransformDirection((isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition)),viewMatrix);
        float highlight = pow(max(0.,dot(n,normalize(v + normalize(vec3(.87,.68,.09))))),155.);
        outgoingLight += vec3(1.,.98,.81)*highlight*(.7+shine);
        if (isOrthographic && shine>.8) {
          // The small coins are mostly in silhouette against the sky.
          // Catch warm bounce on the stamped face and light the rim.
          outgoingLight += diffuseColor.rgb * vec3(.52,.385,.127);
          outgoingLight += vec3(1.,.79,.36)*pow(rim,1.42)*.178;
        }
        float band = smoothstep(.91,.988,abs(r.x)) * smoothstep(-.61,.28,r.y);
        outgoingLight += mirror*(vec3(.89,.74,.55)*band
          + vec3(.14,.23,.42)*smoothstep(.24,.91,r.y));
        #include <opaque_fragment>
      `)
  }
  return mat
}

const gold = enamel(0xffb900, .22, 1.29)
const amber = enamel(0xc77a00, .33, .91)
const red = enamel(0xdf201c, .34, .325)
const steel = enamel(0x526582, .224, .47, true)
const dark = enamel(0x182432, .29, .38)
const white = paint(0xfff5df, .42)

function lathe(parent, profile, mat, segments=80) {
  return mesh(parent, new T.LatheGeometry(profile.map(([x,y]) => new T.Vector2(x,y)), segments), mat)
}

function relief(parent, points, z, depth, mat, bevel) {
  const shape = new T.Shape(points.map(([x,y]) => new T.Vector2(x,y)))
  return mesh(parent, new T.ExtrudeGeometry(shape, {
    depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3,
  }), mat, V(0,0,z))
}

export function spring(scene, position, scale=1) {
  const pad = group(scene, position)
  pad.scale.setScalar(scale)
  const shaft = group(pad, V(0,0,0))
  const cap = group(pad, V(0,0,0))
  lathe(pad, [[0,.01],[.802,.01],[.816,.025],[.816,.133],[.8,.15],[.635,.15],[.62,.134],[.62,.053],[0,.053]], steel)
  rod(pad,V(0,.046,0),V(0,.073,0),.625,.625,dark,64)
  rod(shaft,V(0,.056,0),V(0,.612,0),.308,.308,dark,48)
  for (let i = 0; i < 16; ++i) {
    const a = tau*i/16, x = .723*Math.cos(a), z = .723*Math.sin(a)
    rod(pad,V(x,.147,z),V(x,.161,z),.028,.022,i%2 ? dark : 0x655641,6)
  }
  const coil = Array.from({ length: 181 }, (_,i) => {
    const angle = i * tau / 54
    return V(.382*Math.cos(angle),.078+.53*i/180,.382*Math.sin(angle))
  })
  mesh(shaft, new T.TubeGeometry(new T.CatmullRomCurve3(coil), 220, .046, 10), steel)
  lathe(cap, [[0,.54],[.51,.54],[.54,.59],[.54,.62],[0,.62]], dark)
  lathe(cap, [[0,.582],[.661,.582],[.697,.594],[.718,.624],[.718,.78],[.702,.816],[.671,.832],[.559,.832],[.54,.813],[0,.813]], red)
  rod(cap,V(0,.811,0),V(0,.821,0),.529,.529,0xaa1717,64)
  rod(cap,V(0,.82,0),V(0,.833,0),.523,.523,red,80)
  const star = Array.from({length:10}, (_,i) => {
    const a = i*tau/10 + .52, radius = i%2 ? .208 : .413
    return [Math.cos(a)*radius, Math.sin(a)*radius]
  })
  const emblem = relief(cap,star,0,.009,white,.007)
  emblem.rotation.x = -Math.PI/2
  emblem.position.y = .837

  if (!scene.userData.surfaces) return
  for (const part of [...shaft.children, ...cap.children]) part.userData.dynamic = true
  const base = disc(position.clone().setY(position.y + .15*scale), .816*scale, .15*scale)
  const top = disc(position.clone().setY(position.y + .839*scale), .718*scale, .839*scale)
  // Keep the bottom of the coil anchored and the star rigid. Collision,
  // contact shadow and boots all follow the same moving surface.
  top.setSpringOffset = offset => {
    cap.position.y = offset
    shaft.scale.y = 1 + offset/(.612-.056)
    shaft.position.y = .056*(1-shaft.scale.y)
    top.depth = (.839 + offset)*scale
  }
  top.height = () => position.y + top.depth
  scene.userData.surfaces.push(base, top)
}

export function placeCoins(scene, placements, small=false) {
  const batches = repeat(scene, token => coin(token,small), placements)
  scene.userData.coins.push({ batches, placements })
}

function coin(token, small) {
  // Turn the entire face around so the stamp reads correctly on both sides.
  const face = group(token, V(0,0,0))
  const body = group(face, V(0,0,0))
  body.rotation.x = Math.PI/2
  lathe(body, [[1,0],[1,.127],[.982,.176],
    [.94,.21],[.829,.21],[.79,.182],[.76,.145],[0,.145]], gold, small ? 28 : 80)
  rod(face,V(0,0,.139),V(0,0,.155),.767,.767,amber,small ? 28 : 64)
  const stamp = paint(0xffd232,.31)
  stamp.emissive.setHex(0xe7a00b)
  const hook = new T.CatmullRomCurve3([
    V(-.24,.182,.18),V(-.16,.35,.18),V(.054,.385,.18),V(.218,.26,.18),
    V(.202,.1,.18),V(.022,-.048,.18),V(-.015,-.181,.18),
  ])
  mesh(face,new T.TubeGeometry(hook,small ? 12 : 32,.092,small ? 5 : 10),stamp)
  for (const t of [0,1]) mesh(face,new T.SphereGeometry(.092,small ? 6 : 12,small ? 4 : 8),stamp,hook.getPoint(t))
  rod(face,V(-.015,-.385,.15),V(-.015,-.385,.24),.106,.099,stamp,small ? 10 : 24)
  const back = face.clone()
  back.rotation.y = Math.PI
  token.add(back)
}

export function blocks(scene, position, scale=1) {
  const orange = enamel(0xf98f00,.32,.41)
  const row = group(scene, position)
  row.scale.setScalar(scale)
  row.rotation.y = .715
  for (let i=0; i<3; i++) {
    const g = group(row, V(i*.745,0,0))
    const s = .713
    const center = g.position.clone().multiplyScalar(scale).applyEuler(row.rotation).add(position)
    center.y += s*scale/2
    scene.userData.surfaces?.push({ ...rectangle(center, s*scale, s*scale, row.rotation.y), depth: s*scale })
    g.scale.setScalar(s)
    box(g,V(0,0,0),1,1,1,orange,.077)
    for (let side=0; side<4; side++) {
      const face = group(g,V(0,0,0))
      face.rotation.y = side*tau/4
      for (const x of [-.35,.35]) for (const y of [-.35,.35]) {
        rod(face,V(x,y,.498),V(x,y,.511),.065,.058,0xc26606)
        rod(face,V(x,y,.51),V(x,y,.516),.049,.044,0x773806)
      }
    }
  }
}

export function flag(scene, position, scale=1) {
  scene.userData.surfaces?.push(rectangle(position.clone().setY(position.y + .337*.87*scale),
    .84*.89*scale, .65*.96*scale, -.38))
  scene.userData.surfaces?.push(disc(position.clone().setY(position.y + 2.14*scale), .07*scale, 2.14*scale, 'flagpole'))
  const g = group(scene, position)
  g.scale.set(.89,.87,.96).multiplyScalar(scale)
  box(g,V(0,.167,0),.84,.34,.65,white,.065).rotation.y = -.38
  rod(g, V(0,.28,0), V(0,2.44,0), .087,.059,paint(0xcdcece,.32))
  for (const y of [.36,1.22,2.25]) rod(g,V(0,y,0),V(0,y+.055,0),.103,.103,white)
  mesh(g,new T.SphereGeometry(.16,24,16),gold,V(0,2.46,0))
  const fabric = new T.PlaneGeometry(1,1,32,12)
  const p = fabric.attributes.position
  for (let i=0; i<p.count; i++) {
    const u = p.getX(i)+.5
    p.setXYZ(i, .052+u*1.36, 1.737+p.getY(i)*(.99-.972*u)-.039*Math.sin(u*Math.PI),
      (.05+.073*u)*Math.sin(7.3*u))
  }
  fabric.computeVertexNormals()
  const silk = new T.MeshStandardMaterial({color:0xff2420, emissive: 0x800c03, side:T.DoubleSide, roughness:.48})
  mesh(g,fabric,silk)
}

export function ramp(scene, bottom, top, count=8, width=1, marking=1) {
  scene.userData.surfaces?.push({ ...runway(bottom, top, 1.374*width), depth: .38 })
  const dir = top.clone().sub(bottom)
  const len = dir.length()
  const g = group(scene, bottom)
  g.rotation.order = 'YXZ'
  g.rotation.y = Math.atan2(-dir.x,-dir.z)
  g.rotation.x = Math.asin(dir.y/len)
  g.scale.x = width
  const oak = surface('wood',0xc38748)
  const maple = surface('wood',0xe4a561)
  const slat = len/count
  for (const x of [-.565,.565]) box(g,V(x,-.248,-len/2),.226,.27,len+.03,oak,.021)
  for (let i=0; i<count; ++i) {
    const z = -(i+.5)*slat
    const section = group(g,V(0,0,z))
    const board = box(section,V(0,-.076,0),slat-.01,.152,1.374,i%3===0 ? oak : maple,.019)
    board.rotation.y = Math.PI/2
    for (const x of [-.55,.55]) {
      box(section,V(x,.004,0),.221,.036,slat-.018,oak,.011)
      for (const end of [-1,1]) rod(section,V(x,.021,.15*end),V(x,.032,.15*end),.023,.019,0x533824,8)
    }
    const arrow = relief(section,[[-.211,-.131],[0,.173],[.211,-.131],[.059,-.088],[.059,-.167],[-.059,-.167],[-.059,-.088]],0,.007,white,.004)
    arrow.rotation.x = -Math.PI/2
    arrow.scale.set(marking,marking,1)
    arrow.position.y = .007
  }
}

export function landmarks(scene, project=ground) {
  const wide = project!==ground
  spring(scene,project(524,726),wide ? 1.3 : 1)
  const coins = [
    [project(713,648,.42),wide ? .386 : .325,-.86],
    [project(913,430,1.33),.274,-.93],
    [project(1537,538,-1.24),.383,-.94],
  ]
  for (let i=0; i<3; i++) coins.push([project((wide ? 506 : 516)+i*54,(wide ? 142 : 168)+i*2.2,3.93),.409,-.974])
  placeCoins(scene,coins)
  blocks(scene,project(765,322,2.04),wide ? .956 : 1)
  ramp(scene,project(1254,483,.24),project(wide ? 1331 : 1350,282,2.577),8,wide ? 1.077 : 1,wide ? 1.19 : 1)
  flag(scene,project(1322,169,3.68),wide ? .905 : 1)
}

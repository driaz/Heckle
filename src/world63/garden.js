import { disc, runway } from './collision.js'
import * as T from 'three'
import { V, group, mesh, box, beam, rod, tau, ground as originalGround, randomStream, paint } from './model.js'
import { grain, surface } from './surfaces.js'

const bark = surface('wood',0x814821)
const post = surface('wood',0xc18745)
const rail = surface('wood',0xae7336)
const growth = new T.MeshStandardMaterial({ vertexColors: true, roughness:.62 })
growth.onBeforeCompile = program => {
  program.uniforms.grain = { value: grain }
  program.vertexShader = 'varying vec3 sprig;\n' + program.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\n sprig = position;'
  )
  program.fragmentShader = 'uniform sampler2D grain; varying vec3 sprig;\n' +
    program.fragmentShader.replace('#include <opaque_fragment>', `
    // Sample across the broad face of each spray, including its sides.
    vec3 n = inverseTransformDirection(normal,viewMatrix);
    vec3 axis = abs(n);
    vec2 p = axis.y > max(axis.x,axis.z) ? sprig.xz :
        (axis.x > axis.z ? sprig.zy : sprig.xy);
    vec4 mottling = texture2D(grain,p*8./256.);
    vec4 flecks = texture2D(grain,(p*36.+mottling.rg)/256.);
    outgoingLight *= .84+.255*mottling.g+.077*flecks.a;
    outgoingLight += vec3(.354,.211,.012)*smoothstep(.759,.932,.64*flecks.b+.36*mottling.b);
    vec3 view = inverseTransformDirection((isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition)),viewMatrix);
    float glint = pow(max(0.,dot(n,normalize(view + normalize(vec3(.94,1.,-.47))))),135.);
    outgoingLight += vec3(.136,.151,.080)*glint;
    outgoingLight += diffuseColor.rgb*vec3(.174,.148,.45) + vec3(.001,.015,.018)*max(0.,-n.x);
    // Lift the sunward ends of the sprays in the distant view.
    if (isOrthographic) {
      float tip = smoothstep(-.03,.61,n.y);
      outgoingLight += diffuseColor.rgb * mix(vec3(.082,.119,.019),vec3(.294,.284,.057),tip);
      outgoingLight += vec3(.012,.015,.002)*tip;
    }
    #include <opaque_fragment>
  `)
}

// Each whorl is a ring of separate, slightly overlapping boughs. The
// cross sections flatten towards the end and curl under at the tip.
const sprayProfile = [
  // distance down, reach, half width, thickness
  [0, 0, 0, 0], [.055, .103, .19, .035], [.3, .298, .449, .054],
  [.56, .573, .754, .052], [.752, .818, .95, .054],
  [.849, .911, 1, .058], [.914, .967, .946, .055],
  [.957, .99, .844, .05], [.989, .987, .628, .038], [1.013, .967, 0, 0],
]
function whorl(parent, y, r, h, count, rng, color, top, small) {
  const vertices = [], colors = [], triangles = []
  // In the panorama each distant branch is only a few pixels wide.
  // Keep its curl and tip, with fewer intermediate cross sections.
  const profile = small ? [0,2,3,4,6,8,9].map(i=>sprayProfile[i]) : sprayProfile
  const base = new T.Color(color), tip = new T.Color(top)
  const phase = rng(0,tau)
  function spray(angle, length, width, fall, shade, lift) {
    const start = vertices.length/3
    const sides = small ? (lift ? 5 : 8) : (lift ? 7 : 11)
    const radial = V(Math.sin(angle),0,Math.cos(angle))
    const across = V(radial.z,0,-radial.x)
    const curve = rng(-.034,.034)
    for (const [i,[t,reach,span,thickness]] of profile.entries()) {
      const centre = radial.clone().multiplyScalar(length*reach + lift*t)
      centre.y = h - fall*t
      centre.addScaledVector(across,curve*r*t)
      for (let j=0; j<sides; j++) {
        const theta = tau*j/sides
        const lateral = Math.cos(theta)*span
        const arch = thickness*Math.sin(theta)
        const curl = Math.max(0,t-.82)*lateral*lateral
        const p = centre.clone().addScaledVector(across,lateral*width)
        p.addScaledVector(radial,arch*length*.83 - .012*r*lateral*lateral)
        p.y += arch*fall*.49 + .012*h*lateral*lateral + curl*h*.156
        const tint = tip.clone().lerp(base,Math.min(1,t*.98))
        tint.multiplyScalar(shade*(.924+.124*Math.sin(theta) + .044*lateral))
        vertices.push(p.x,p.y,p.z)
        colors.push(tint.r,tint.g,tint.b)
        if (!i) continue
        const a = start+(i-1)*sides+j, b = start+(i-1)*sides+(j+1)%sides
        if (i>1) triangles.push(a,b,a+sides)
        if (i<profile.length-1) triangles.push(b,b+sides,a+sides)
      }
    }
  }
  const width = r*Math.sin(Math.PI/count)
  for (let i=0;i<count;i++) {
    const a = phase + tau*i/count
    spray(a, r*rng(.949,.996), width*1.096, h*rng(.941,1.046),rng(.94,1.09),0)
    if (r>.5) {
      const t = rng(.568,.782)
      spray(a+Math.PI/count, r*t, width*.64, h*t, rng(.891,1.087), .078*r)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(triangles)
  geo.computeVertexNormals()
  mesh(parent,geo,growth,V(0,y,0))
}

export function trunkCollider(scene, position, scale) {
  const top = position.clone().setY(position.y + 3.39*scale)
  scene.userData.surfaces?.push(disc(top, .405*scale, 3.39*scale, 'trunk'))
}

export function fir(scene, position, scale, rng, small=false) {
  trunkCollider(scene,position,scale)
  const g = group(scene,position)
  g.scale.setScalar(scale)
  const trunk = new T.LatheGeometry([[.44,-.04],[.406,.12],[.348,.34],[.325,1],[.17,2.6]]
    .map(([x,y]) => new T.Vector2(x,y)),48)
  const p = trunk.attributes.position
  for (let i=0;i<p.count;i++) {
    const a = Math.atan2(p.getX(i),p.getZ(i))
    const f = 1+.088*Math.cos(a*9+p.getY(i)*.64)+.052*Math.sin(a*4)
    p.setXYZ(i,p.getX(i)*f,p.getY(i),p.getZ(i)*f)
  }
  trunk.computeVertexNormals()
  mesh(g,trunk,bark)
  for (let j=0;j<8;j++) {
    const a = tau*j/8
    rod(g,V(.24*Math.cos(a),.34,.24*Math.sin(a)),V(.57*Math.cos(a),.02,.57*Math.sin(a)),.143,.053,bark,8)
  }
  const tiers = [
    [1.01,1.015,1.18,15,0x1a792e,0x61aa30],
    [1.67,.831,1.05,14,0x29962e,0x6db52b],
    [2.23,.653,.901,13,0x489d28,0x82b823],
    [2.72,.465,.67,10,0x5da527,0x9bc22d],
  ]
  for (const [y,r,h,n,base,tip] of tiers) {
    whorl(g,y,r,h,n,rng,base,tip,small)
  }
}

const sphere = new T.SphereGeometry(1,12,8)
// Shallow folded, pointed leaves sharing one mesh across all the shrubs.
const leaflet = new T.SphereGeometry(1,5,3)
const positions = leaflet.attributes.position
for (let i=0;i<positions.count;i++) {
  const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i)
  positions.setXYZ(i,x*(.94-.33*y),y,z*.47 + .36*(1-Math.abs(x)) - .67*y*y)
}
leaflet.computeVertexNormals()
const petal = new T.SphereGeometry(1,6,3)
function oval(g, pos, x,y,z, mat) {
  const o = mesh(g,x<.25 ? petal : sphere,mat,pos)
  o.scale.set(x,y,z)
  return o
}
export function bush(scene, position, size, rng) {
  const shrub = group(scene,position)
  shrub.scale.setScalar(size)
  const greens = [0x1d792d,0x368e25,0x62a71e,0x77b51c,0x9cc638]
  const lobes = []
  function lobe(p,x,y,z,material) {
    lobes.push(oval(shrub,p,x,y,z,material))
  }
  // A loose ring of overlapping leafy clumps below an off-centre crown.
  lobe(V(0,.56,0),.744,.57,.69,greens[0])
  for (let i=0;i<7;i++) {
    const a = (i+.37)*tau/7
    const r = rng(.34,.49)
    lobe(V(.622*Math.sin(a),rng(.353,.563),.61*Math.cos(a)),r,r*rng(.84,1.1),r,greens[i%3])
  }
  lobe(V(-.277,1,-.197),.632,.593,.59,greens[2])
  lobe(V(.335,.94,-.05),.545,.517,.553,greens[3])
  lobe(V(-.112,.978,.32),.572,.506,.493,greens[2])
  for (let i=0;i<68;i++) {
    const a = i===0 ? -.165 : i===12 ? .687 : rng(0,tau)
    const t = i===0 ? .136 : i===12 ? .52 : rng(-.39,1.43)
    // Find the outer skin of the cluster along this ray so the small
    // flowers and leaves sit on the bush even between unequal lobes.
    const center = V(0,.64,0)
    const direction = V(Math.cos(t)*Math.sin(a),Math.sin(t),Math.cos(t)*Math.cos(a))
    let reach = 0
    for (const o of lobes) {
      const d = direction.clone().divide(o.scale)
      const delta = center.clone().sub(o.position).divide(o.scale)
      const b = delta.dot(d), c = delta.lengthSq()-1
      const discriminant = b*b-c*d.lengthSq()
      if (discriminant>=0) reach=Math.max(reach,(Math.sqrt(discriminant)-b)/d.lengthSq())
    }
    const pos = center.clone().addScaledVector(direction,reach-.018)
    const cluster = group(shrub,pos)
    cluster.quaternion.setFromUnitVectors(V(0,0,1),direction)
    if (i%10===0 || i===12) {
      for (let k=0;k<5;k++) {
        const s = k*tau/5
        oval(cluster,V(.093*Math.sin(s),.093*Math.cos(s),.045),.063,.092,.045,0xffda20).rotation.z = -s
      }
      oval(cluster,V(0,0,.073),.05,.05,.032,0xef9514)
    } else {
      const span = rng(.07,.123)
      const shade = Math.floor(T.MathUtils.clamp((t+.65)*1.6 + rng(-.6,1.94),0,4))
      cluster.rotation.z += rng(-.66,.66)
      for (let j=0;j<3;j++) {
        const theta = (j-1)*1.08 + a
        const o = mesh(cluster,leaflet,greens[(shade+j%2)%5],
          V(-.81*span*Math.sin(theta),.81*span*Math.cos(theta),.028))
        o.scale.set(span*.671,span*rng(.95,1.35),span*.74)
        o.rotation.z = theta
      }
    }
  }
}

export function railFence(scene, bases, scale) {
  const forward = bases.at(-1).clone().sub(bases[0]).normalize()
  const toward = V(-forward.z,0,forward.x)
  const offset = (p, side, up, out) => p.clone().addScaledVector(forward,side*scale)
    .addScaledVector(toward,out*scale).add(V(0,up*scale,0))
  const railTop = (p,end) => offset(p,end,.601,-.079)
  scene.userData.surfaces?.push({
    ...runway(railTop(bases[0],-.39), railTop(bases.at(-1),.39), .14*scale),
    depth: .61*scale, barrier: 'fence',
  })
  for (const base of bases) {
    scene.userData.surfaces?.push(disc(offset(base,0,.94,0), .15*scale, .94*scale, 'post'))
    const g = group(scene,base)
    g.rotation.y = Math.atan2(toward.x,toward.z)
    g.scale.setScalar(scale)
    box(g,V(0,.436,0),.309,.94,.289,post,.029)
    for (const [x,length] of [[-.083,.41],[.054,.27]]) {
      const cut = V(x,.035,.145)
      rod(g,cut,cut.clone().add(V(.018,length,0)),.009,.002,0x653919,5)
    }
    const cap = rod(g,V(0,.894,0),V(0,.989,0),.206,.052,post,4)
    cap.rotation.y = Math.PI*.25
    rod(g,V(0,.492,.137),V(0,.492,.17),.049,.039,paint(0x654628,.42),10)
    rod(g,V(0,.492,.17),V(0,.492,.178),.032,.029,paint(0xad8e57,.36),8)
  }
  beam(scene,offset(bases[0],-.39,.491,-.079),offset(bases.at(-1),.39,.491,-.079),
    .14*scale,.22*scale,rail,.026)
  beam(scene,offset(bases[0],-.372,.453,.001),offset(bases.at(-1),.372,.453,.001),
    .012*scale,.017*scale,0x86481d,.004)
}

export function garden(scene, ground=originalGround) {
  const fence = (scene,points,height,scale) => railFence(scene,points.map(([x,y])=>ground(x,y,height)),scale)
  const rng = randomStream(437)
  const wide = ground !== originalGround
  fir(scene,ground(wide ? 192 : 206,628),wide ? 1.27 : 1,rng)
  const summit = wide ? ground(1090,241,2.48) : ground(1129,248,2.48)
  fir(scene,summit,wide ? .752 : .68,rng)
  fir(scene,ground(1500,309,1.94),.63,rng)
  bush(scene,ground(106,649),.53,rng)
  bush(scene,ground(147,715),.42,rng)
  bush(scene,ground(424,231,2.99),wide ? .723 : .605,rng)
  bush(scene,ground(1203,811,-1.55),wide ? .61 : .509,rng)
  bush(scene,ground(1542,303,1.94),.48,rng)
  fence(scene,[[329,604],[436,584]],0,1)
  fence(scene,[[1014,762],[1105,811]],-1.55,.847)
  fence(scene,[[1281,811],[1353,782]],-1.55,.866)
  fence(scene,[[963,306],[1003,302],[1045,297]],1.94,.765)
  fence(scene,[[1187,249],[1251,255]],2.48,.753)
}

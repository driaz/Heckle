import * as T from 'three'
import { V, group, mesh, box, beam, rod, tau, ground, randomStream, paint } from './model.js'
import { surface } from './surfaces.js'

const bark = surface('wood',0x814821)
const post = surface('wood',0xc18745)
const rail = surface('wood',0xae7336)
const growth = new T.MeshStandardMaterial({ vertexColors: true, roughness:.46 })
growth.onBeforeCompile = program => {
  program.fragmentShader = program.fragmentShader.replace('#include <opaque_fragment>', `
    vec3 n = inverseTransformDirection(normal,viewMatrix);
    vec3 view = inverseTransformDirection(normalize(vViewPosition),viewMatrix);
    float glint = pow(max(0.,dot(n,normalize(view + normalize(vec3(.94,1.,-.47))))),135.);
    outgoingLight += vec3(.4,.39,.16)*glint;
    outgoingLight += diffuseColor.rgb*vec3(.06,.117,.334) + vec3(.001,.015,.018)*max(0.,-n.x);
    #include <opaque_fragment>
  `)
}

// A fluted trunk and four overlapping skirts. Each whorl has a curled
// underside, broad lobes at the edge and smaller secondary tips.
function whorl(parent, y, r, h, count, phase, color, top) {
  const profile = [
    [0,.04],[.59,.02],[.83,-.03],[.93,-.015],[.99,.033],[1,.093],
    [.97,.169],[.89,.278],[.76,.421],[.61,.582],[.45,.759],[.31,.9],
    [.2,.982],[.09,1.025],[0,1.03],
  ]
  const geo = new T.LatheGeometry(profile.map(([x,y]) => new T.Vector2(x,y)),count*12)
  const pos = geo.attributes.position
  const colors = []
  const base = new T.Color(color), tip = new T.Color(top)
  for (let i = 0; i < pos.count; ++i) {
    const a = Math.atan2(pos.getX(i), pos.getZ(i))
    const t = pos.getY(i)
    const lobe = (1-Math.cos(a*count+phase))*.5
    const k = Math.pow(lobe,4) * (1-Math.min(1,Math.max(0,t)*1.35))
    const radius = r * (1-.052*k+.024*Math.sin(a*3+phase))
    const dy = (.076*k+.02*Math.sin(a*5+phase)) * (1-t)
    pos.setXYZ(i,pos.getX(i)*radius, (t+dy)*h, pos.getZ(i)*radius)
    const tint = base.clone().lerp(tip,Math.max(0,t)).multiplyScalar((1-.23*k)*(.97+.06*Math.cos(5*a+phase)))
    colors.push(tint.r,tint.g,tint.b)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  mesh(parent,geo,growth,V(0,y,0))
}

function fir(scene, position, scale, rng) {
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
    [1.01,.996,1.18,14,0x14752c,0x62a932],
    [1.67,.805,1.05,13,0x248731,0x6db52b],
    [2.23,.623,.901,12,0x37952b,0x7cbe25],
    [2.72,.451,.64,10,0x55a329,0xa4d42a],
  ]
  for (const [y,r,h,n,base,tip] of tiers) {
    whorl(g,y,r,h,n,rng(0,tau),base,tip)
    if (r>.5) whorl(g,y+h*.305,r*.811,h*.61,n+4,rng(0,tau),base,tip)
  }
}

const sphere = new T.SphereGeometry(1,15,10)
function oval(g, pos, x,y,z, mat) {
  const o = mesh(g,sphere,mat,pos)
  o.scale.set(x,y,z)
  return o
}
function bush(scene, position, size, rng) {
  const shrub = group(scene,position)
  shrub.scale.setScalar(size)
  const greens = [0x218230,0x349127,0x509f23,0x67b62b,0x6ba92c]
  const lobes = []
  function lobe(p,x,y,z,material) {
    lobes.push(oval(shrub,p,x,y,z,material))
  }
  lobe(V(0,.53,0),.96,.714,.93,greens[0])
  for (let i=0;i<8;i++) {
    const a = i*tau/8
    lobe(V(.58*Math.sin(a),rng(.43,.64),.58*Math.cos(a)),.45,.495,.465,greens[i%3])
  }
  lobe(V(-.08,1,0),.809,.65,.773,greens[3])
  for (let i=0;i<78;i++) {
    const a = i===0 ? -.165 : i===10 ? .683 : rng(0,tau)
    const t = i===0 ? -.04 : i===10 ? .14 : rng(-.39,1.43)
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
    if (i%10===0) {
      for (let k=0;k<5;k++) {
        const s = k*tau/5
        oval(cluster,V(.081*Math.sin(s),.081*Math.cos(s),.031),.055,.078,.044,0xffda20).rotation.z = -s
      }
      oval(cluster,V(0,0,.073),.05,.05,.032,0xef9514)
    } else {
      oval(cluster,V(0,0,0),.06,.107,.037,greens[i%5]).rotation.z = a
    }
  }
}

function fence(scene, points, height, scale) {
  const bases = points.map(([x,y])=>ground(x,y,height))
  const forward = bases.at(-1).clone().sub(bases[0]).normalize()
  const toward = V(-forward.z,0,forward.x)
  const offset = (p, side, up, out) => p.clone().addScaledVector(forward,side*scale)
    .addScaledVector(toward,out*scale).add(V(0,up*scale,0))
  for (const base of bases) {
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

export function garden(scene) {
  const rng = randomStream(437)
  fir(scene,ground(206,630),1,rng)
  fir(scene,ground(1129,248,2.48),.68,rng)
  fir(scene,ground(1500,309,1.94),.63,rng)
  bush(scene,ground(106,649),.53,rng)
  bush(scene,ground(147,715),.42,rng)
  bush(scene,ground(424,231,2.99),.605,rng)
  bush(scene,ground(1203,811,-1.55),.509,rng)
  bush(scene,ground(1542,303,1.94),.48,rng)
  fence(scene,[[329,604],[436,584]],0,1)
  fence(scene,[[1014,762],[1105,811]],-1.55,.847)
  fence(scene,[[1281,811],[1353,782]],-1.55,.866)
  fence(scene,[[963,306],[1003,302],[1045,297]],1.94,.765)
  fence(scene,[[1187,249],[1251,255]],2.48,.753)
}

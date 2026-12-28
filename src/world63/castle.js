import { batchStatic } from './batch.js'
import { fortGate } from './fort-gate.js'
import { disc, rectangle } from './collision.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { group, mesh, rod, V, tau, randomStream } from './model.js'
import { deck } from './panorama.js'
import { surface } from './surfaces.js'
import { flag } from './landmarks.js'

const masonry = [0xb39d82,0xc4af96,0xb4a28f,0xbda88c,0xa99683,0x9a876e,
  0xdfd0b8,0xebddcb,0xd5c4ad].map(tint => surface('slab',tint))
const ash = 0x786958
const oak = surface('wood',0x784021)
const iron = 0x452c22
const gilt = new T.MeshStandardMaterial({color:0xec9a27,roughness:.365,metalness:.24})
const scarlet = new T.MeshStandardMaterial({
  color:0xf92d1e,emissive:0x970f04,side:T.DoubleSide,roughness:.83,
})
const flame = new T.MeshBasicMaterial({color:new T.Color(5.8,2.54,.61)})

function lantern(parent,x,y,z,size) {
  const g = group(parent,V(x,y,z))
  g.scale.setScalar(size)
  rod(g,V(0,-.24,-.19),V(0,-.094,0),.031,.042,iron,7)
  rod(g,V(0,-.161,0),V(0,-.081,0),.098,.121,iron,8)
  rod(g,V(0,-.081,0),V(0,.096,0),.077,.067,flame,8)
  rod(g,V(0,.096,0),V(0,.183,0),.125,.024,iron,8)
  for (const side of [-1,1]) {
    rod(g,V(.078*side,-.104,.02),V(.073*side,.116,.02),.011,.011,iron,6)
  }
  const light = new T.PointLight(0xff9c27,2.71*size*size,1.29*size,1.75)
  light.position.set(0,.022,.084)
  g.add(light)
}

// Two layers of cloth follow the same pleats. A shorter red inset
// exposes a narrow gold hem along both sides and the pointed end.
function banner(parent,x) {
  const g = group(parent,V(x,2.352,.267))
  rod(g,V(-.504,0,0),V(.504,0,0),.044,.044,iron,10)
  for (const side of [-1,1]) {
    mesh(g,new T.SphereGeometry(.072,10,7),gilt,V(.487*side,0,0))
    rod(g,V(.426*side,0,-.341),V(.426*side,0,0),.032,.032,iron,8)
  }
  for (const inset of [0,1]) {
    const geo = new T.PlaneGeometry(1,1,16,9)
    const p = geo.attributes.position
    for (let i=0;i<p.count;i++) {
      const u = p.getX(i)*2, t = .5-p.getY(i)
      const w = u*(.383-inset*.041)
      const fold = .037*Math.sin(12*w+.6*t)+.046*Math.sin(t*Math.PI)
      p.setXYZ(i,w,-.019-inset*.026-t*(1.488-.243*Math.abs(u)-inset*.116),.011+fold+inset*.021)
    }
    geo.computeVertexNormals()
    mesh(g,geo,inset ? scarlet : gilt)
  }
  const shape = new T.Shape()
  for (let i=0;i<10;i++) {
    const a = i*tau/10, r = i%2 ? .124 : .264
    const x = Math.sin(a)*r, y = Math.cos(a)*r
    if (i===0) shape.moveTo(x,y)
    else shape.lineTo(x,y)
  }
  shape.closePath()
  const star = new T.ExtrudeGeometry(shape,{depth:.009,bevelSize:.007,bevelThickness:.004,bevelSegments:1})
  mesh(g,star,new T.MeshStandardMaterial({color:0xfff2cd,emissive:0x736751}),V(0,-.682,.121))
}

function brick(parent,x,y,z,w,h,d,material,r=.025) {
  return mesh(parent,new RoundedBoxGeometry(w,h,d,1,r),material,V(x,y,z))
}

// Wrap a chamfered cuboid around a circle. Its two radial end faces
// meet the adjacent stone at the same angle, even on the inner wall.
function wedge(parent,radius,depth,y,height,angle,arc,material,bevel=.024) {
  const length = radius*arc
  const geometry = new RoundedBoxGeometry(length,height,depth,1,bevel)
  const p = geometry.attributes.position
  for (let i=0;i<p.count;i++) {
    const a = angle+p.getX(i)/radius
    const r = radius+p.getZ(i)
    p.setXYZ(i,r*Math.sin(a),p.getY(i)+y,r*Math.cos(a))
  }
  geometry.computeVertexNormals()
  return mesh(parent,geometry,material)
}

function arch(parent,center,inner,thickness,depth,n,rng) {
  const ring = group(parent,center)
  ring.rotation.x = -Math.PI/2
  const arc = Math.PI/n
  for (let i=0;i<n;i++) {
    const key = i===(n-1)/2
    wedge(ring,inner+thickness*.5,thickness+(key ? .052 : 0),0,depth+(key ? .048 : 0),
      (i+.5)*arc-Math.PI/2,arc-.006,masonry[Math.floor(rng(6,9))],.016)
  }
}

// Ivy follows the mortar around each tower. Alternating folded leaves
// curl away from the round surface in short hanging runs.
function ivy(parent,left) {
  const rng = randomStream(left ? 768 : 356)
  const colors = [0x608416,0x7ea517,0x98b317,0x425f0d,0x718c12]
  const leaf = new T.BufferGeometry()
  leaf.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0,-.66,-.26,.15,-.577,-.717,.184,0,-1.414,.57,
    .59,-.717,.159,.642,-.26,.161,0,-.498,.427,
  ],3))
  leaf.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6])
  leaf.computeVertexNormals()
  const point = (a,y) => {
    const r = y>.43 ? .892 : .961
    return V(r*Math.sin(a),y,r*Math.cos(a))
  }
  function trail(a0,y0,da,dy,n) {
    let prev = point(a0,y0)
    for (let j=1;j<=n;j++) {
      const t = j/n
      const a = a0+t*da+.047*Math.sin(t*10)
      const p = point(a,y0+t*dy+.035*Math.sin(t*11))
      rod(parent,prev,p,.016,.013,0x516217,5)
      prev = p
      for (const sign of [-1,1]) {
        const q = mesh(parent,leaf,colors[Math.floor(rng(0,colors.length))],p)
        q.scale.setScalar(rng(.092,.167)*(1-t*.32))
        q.rotation.set(-rng(.021,.255),a,sign*rng(.343,1.5),'YXZ')
      }
    }
  }
  if (left) {
    trail(-1.31,1.59,1.834,-.24,15)
    trail(-.525,1.46,-.01,-.935,9)
    trail(.19,1.386,.11,-.375,4)
  } else {
    trail(1.19,1.25,-.92,-.047,8)
    trail(.49,1.259,.124,-.698,6)
    trail(-.76,.634,.418,-.364,5)
  }
}

function tower(parent,x,rng) {
  const g = group(parent,V(x,0,-.683))
  rod(g,V(0,-.043,0),V(0,3.175,0),.741,.741,ash,32)
  function row(y,h,outer,n,offset,light=false,opening=false) {
    const cut = opening ? .201 : 0
    const span = (tau-2*cut)/n
    for (let i=0;i<n;i++) {
      const tint = light ? rng(6,9) : rng(0,5)
      wedge(g,outer-.12,.24,y+h/2,h-.006,cut+(i+.5+offset)*span,
        span-.007,masonry[Math.floor(tint)],.021)
    }
  }
  row(0,.29,.945,12,.45)
  row(.29,.146,.904,12,0)
  for (let i=0;i<6;i++) {
    const slit = i===4
    row(.436+i*.372,.372,.873,slit ? 10 : 11,slit ? 0 : i%2*.5,false,slit)
  }
  row(2.67,.126,.91,14,.5,true)
  for (let i=0;i<12;i++) {
    const a = (i+.5)*tau/12
    brick(g,.888*Math.sin(a),2.854,.888*Math.cos(a),.236,.237,.25,masonry[i%4])
      .rotation.y = a
  }
  row(2.939,.167,1.015,14,.5,true)
  row(3.106,.242,1.055,12,0,true)
  rod(g,V(0,3.139,0),V(0,3.217,0),.89,.89,ash,32)
  for (let i=0;i<8;i++) {
    wedge(g,.897,.303,3.487,.304,(i+.093)*tau/8,.421,masonry[6+(i%3)],.027)
  }
  // Recess the narrow arched light into a break in the masonry course.
  brick(g,0,2.071,.733,.31,.425,.038,0x331e11)
  arch(g,V(0,2.268,.856),.149,.068,.128,7,rng)
  for (const side of [-1,1]) brick(g,.181*side,2.08,.857,.064,.391,.108,masonry[3],.013)
  brick(g,0,1.874,.871,.524,.079,.192,masonry[6],.016)
  lantern(g,0,2.021,.816,.561)
  ivy(g,x<0)
}

function gate(g,rng) {
  const span = 2.48
  for (const side of [-1,1]) {
    for (let j=0;j<6;j++) {
      const a = .793
      const seam = j%2 ? 1.739 : 1.414
      for (const [lo,hi] of [[a,seam],[seam,span]]) {
        brick(g,side*(lo+hi)/2,.184+j*.365,-.565,hi-lo-.007,.366,1.149,
          masonry[Math.floor(rng(0,6))])
      }
    }
    for (let j=0;j<3;j++) {
      brick(g,side*.73,.159+j*.311,.014,.282,.308,.384,masonry[6+j%3])
    }
    brick(g,side*.731,.13,.061,.34,.256,.422,masonry[8])
    brick(g,side*.737,.944,.056,.333,.091,.396,masonry[6])
  }
  // The spandrel spans the opening above the arch. No wall passes
  // through the passage, leaving room for a pair of recessed doors.
  const face = new T.Shape()
  face.moveTo(-.82,2.19)
  face.lineTo(-.82,.92)
  face.absarc(0,.92,.82,Math.PI,0,true)
  face.lineTo(.82,2.19)
  face.closePath()
  mesh(g,new T.ExtrudeGeometry(face,{depth:1.092,bevelEnabled:false}),masonry[3],V(0,0,-1.104))
  arch(g,V(0,.927,.037),.601,.275,.348,11,rng)
  // Continue the opening through to the back lawn. The jambs carry
  // the small keep and its pennant above the open passage.
  for (const side of [-1,1]) {
    for (let j=0;j<4;j++) {
      brick(g,side*.712,.206+j*.41,-.89,.174,.405,1.34,masonry[6+j%3])
    }
  }
  brick(g,0,1.668,-1.34,1.598,.17,.44,masonry[7])
  const leaves = []
  const light = new T.PointLight(0xffb23c,1.021,1.42,1.68)
  light.position.set(0,.336,-.329)
  g.add(light)
  for (const side of [-1,1]) {
    const door = new T.Group()
    for (let i=0;i<4;i++) {
      const u=(i+.5)*.163
      const h=.966+Math.sqrt(Math.max(0,.645**2-(.65-u)**2))
      brick(door,-side*u,h/2,0,.161,h,.089,oak,.012)
    }
    for (const y of [.24,.953]) {
      brick(door,-side*.263,y,.05,.423,.062,.042,iron,.01)
      for (const x of [.121,.263,.414]) rod(door,V(-side*x,y,.072),V(-side*x,y,.106),.018,.014,0xcd9c53,8)
    }
    rod(door,V(-.582*side,.617,.028),V(-.582*side,.617,.13),.036,.042,0xe3a442,9)
    // Bake the boards and fittings per leaf before placing the hinges.
    batchStatic(door,true)
    for (const part of door.children) {
      part.userData.dynamic = true
      part.castShadow = false
    }
    door.position.set(.65*side,0,-.113)
    door.name = side<0 ? 'West gate leaf' : 'East gate leaf'
    g.add(door)
    leaves.push(door)
  }
  for (const side of [-1,1]) {
    lantern(g,side*.98,.821,.24,.956)
    banner(g,side*1.578)
  }
  for (let j=0;j<9;j++) {
    brick(g,(j-4)*.531,2.242,-.19,.525,.157,.594,masonry[6+j%3])
    if (j%2===0) brick(g,(j-4)*.531,2.465,-.116,.442,.325,.452,masonry[6+j%3])
  }
  for (let j=0;j<8;j++) {
    brick(g,(j-3.5)*.574,2.087,.025,.265,.237,.235,masonry[2+j%3])
  }
  // The small keep rises behind the curtain wall and carries the pennant.
  brick(g,.303,2.119,-1.171,1.137,1.019,.789,masonry[3])
  for (let i=0;i<3;i++) brick(g,.303+(i-1)*.432,2.68,-1.17,.428,.247,.921,masonry[6+i])
  flag(g,V(.342,2.749,-1.17),1.002)
  return leaves
}

function forecourt(g,rng) {
  for (let j=0;j<7;j++) {
    const center=-.042-Math.max(0,j-1)*.206
    for (let i=0;i<5;i++) {
      const x=center+(i-2)*.441+(j%2 ? .082 : -.081)
      brick(g,x,-.027+j*.001,.19+j*.385,.435,rng(.208,.232),.379,
        masonry[[1,2,6,8][Math.floor(rng(0,4))]],.026).rotation.y = rng(-.032,.032)
    }
  }
  for (const side of [-1,1]) {
    const post = group(g,V(-1.226+1.124*side,0,2.257+.21*side))
    post.rotation.y=-.58
    brick(post,0,.286,0,.473,.559,.493,masonry[6])
    brick(post,0,.606,0,.539,.208,.544,masonry[7])
  }
}

export function castle(scene,court) {
  const rng = randomStream(207)
  const g = group(scene,deck(1458,212,court+.029))
  const surfaces = scene.userData.surfaces
  forecourt(g,rng)
  const leaves = gate(g,rng)
  if (surfaces) {
    const at = (x,y,z) => g.position.clone().add(V(x,y,z))
    const solid = (p,w,d,height,yaw=0) => surfaces.push({ ...rectangle(p,w,d,yaw), depth: height })
    for (const side of [-1,1]) {
      solid(at(side*1.52,2.32,-.54),1.92,1.24,2.32)
      solid(at(side*.72,1.62,-1.37),.32,.42,1.62)
    }
    const headroom = 1.4
    solid(at(0,2.32,-.54),1.12,1.24,2.32-headroom)
    solid(at(.303,2.804,-1.17),1.29,.92,2.804-headroom)
    const passage = rectangle(at(0,1.55,-.113),1.12,.10)
    passage.depth = 1.55
    passage.gate = fortGate(g,leaves,headroom)
    surfaces.push(passage)
    surfaces.push(disc(at(.342,4.893,-1.17),.07,2.144,'flagpole'))
    solid(at(.342,3.043,-1.17),.75,.63,.294,-.38)
    for (const x of [-2.699,2.842]) {
      surfaces.push(disc(at(x,3.35,-.683),.96,3.35,'tower'))
      for (let i=0;i<8;i++) {
        const a = (i+.093)*tau/8
        solid(at(x+.897*Math.sin(a),3.639,-.683+.897*Math.cos(a)),.378,.303,.304,a)
      }
    }
    for (const side of [-1,1]) {
      solid(at(-1.226+1.124*side,.71,2.257+.21*side),.54,.54,.71,-.58)
      solid(at(side*.73,.99,.055),.33,.4,.99)
    }
    for (let j=0;j<9;j+=2) solid(at((j-4)*.531,2.628,-.116),.442,.452,.325)
    for (let j=0;j<7;j++) {
      surfaces.push(rectangle(at(-.042-Math.max(0,j-1)*.206+(j%2 ? .082 : -.081),
        .084+j*.001,.19+j*.385),2.2,.385))
    }
  }
  tower(g,-2.699,rng)
  tower(g,2.842,rng)
}

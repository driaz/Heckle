import { disc, rectangle, runway } from './collision.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { block } from './terrain.js'
import { deck } from './panorama.js'
import { ramp } from './landmarks.js'
import { V, box, mesh, rod, paint, randomStream } from './model.js'
import { surface } from './surfaces.js'

const steps = [0xd6cbb1,0xbaa891,0xcdbfa1,0xa7977c].map(color => surface('slab',color))

// Lay the stones across the direction of travel. Each tread bears on
// the previous course, with a warm stone stringer under the overhang.
function stairs(scene,from,to,count,width,rng) {
  const base = deck(...from)
  const stride = deck(...to).sub(base).divideScalar(count)
  const depth = Math.hypot(stride.x,stride.z)
  const right = V(-stride.z,0,stride.x).normalize()
  const yaw = Math.atan2(-right.z,right.x)
  for (let i=0; i<count; i++) {
    const pos = base.clone().addScaledVector(stride,i+.5)
    const span = width*rng(.94,1.046)
    const forward = V(-right.z,0,right.x)
    const bed = (u,v) => pos.clone().addScaledVector(right,(u-.5)*(span-.053))
      .addScaledVector(forward,(v-.5)*(depth+.078))
    const top = pos.y-stride.y*.5+.018
    for (let j=0;j<3;j++) {
      block(scene,bed,[0,1,0,1],top-.387*j,.431,false,rng,.983,j,4)
    }
    const slab = (a,b,index) => {
      const center = pos.clone().addScaledVector(right,(a+b)*span/2)
      center.y += rng(-.012,.015)+.026
      const size = depth+rng(.052,.118), angle = yaw+rng(-.024,.024)
      box(scene,center,span*(b-a),stride.y+.066,size,steps[index],.041).rotation.y = angle
      scene.userData.surfaces?.push({
        ...rectangle(center.clone().setY(center.y + stride.y/2 + .033), span*(b-a), size, angle),
        depth: 1.2 + stride.y, riser: stride.y,
      })
    }
    const joint = rng(-.221,.152)
    if (i%3===1) slab(-.5,.5,2)
    else {
      slab(-.5,joint,i%3)
      slab(joint,.5,(i+1)%4)
    }
  }
}

const planks = [0xd79951,0xb47538,0xe3aa66,0xcf904a].map(tint=>surface('wood',tint))
const cord = paint(0x985027)
const rope = paint(0xe8a756)
const peg = paint(0x79411b,.46)

// The deck follows a shallow hanging curve. The handrail sags further
// between its anchor posts, with ties running down to individual boards.
function bridge(scene,from,to,width,sag,rng) {
  const a = deck(...from), b = deck(...to)
  const axis = b.clone().sub(a)
  const right = V(-axis.z,0,axis.x).normalize()
  const yaw = Math.atan2(-right.z,right.x)
  const along = (t,side=0,lift=0,drop=sag) => {
    const p = a.clone().lerp(b,t).addScaledVector(right,side*width/2)
    p.y += .085+lift-4*drop*t*(1-t)
    return p
  }
  scene.userData.surfaces?.push(runway(along(0,0,.0445), along(1,0,.0445), width, sag))
  const length = axis.length()
  const n = Math.max(8,Math.round(length/.204))
  for (let i=0;i<n;i++) {
    const t = (i+.5)/n
    const board = new RoundedBoxGeometry(width+rng(.024,.132),.089,length/n-.009,1,.018)
    const plank = mesh(scene,board,planks[i%4],along(t))
    const slope = (axis.y-4*sag*(1-2*t))/length
    plank.rotation.set(Math.atan(slope),yaw,rng(-.033,.033),'YXZ')
    for (const side of [-.78,.78]) {
      rod(scene,along(t,side,.031),along(t,side,.057),.025,.022,peg,6)
    }
  }
  for (const side of [-1,1]) {
    for (const t of [0,1]) {
      const post = mesh(scene,new RoundedBoxGeometry(.146,.72,.151,1,.018),
        planks[1],along(t,side,.192))
      post.rotation.y = yaw
      scene.userData.surfaces?.push(disc(along(t,side,.552),.1,.72,'bridge post'))
      for (const h of [.365,.412]) rod(scene,along(t,side,h),along(t,side,h+.04),.114,.114,rope,10)
    }
    const rail = t => along(t,side,.411,sag+.109)
    scene.userData.surfaces?.push({
      ...runway(along(0,side,.438),along(1,side,.438),.054,sag+.109),
      depth: .51, barrier: 'rope',
    })
    for (let i=1;i<n;i+=2) {
      const t = (i+.5)/n
      rod(scene,along(t,side,-.064),rail(t),.014,.014,cord,6)
    }
    for (const top of [false,true]) {
      const curve = new T.CatmullRomCurve3(Array.from({length:13},(_,i)=>
        top ? rail(i/12) : along(i/12,side*.78,-.071)))
      mesh(scene,new T.TubeGeometry(curve,24,top ? .027 : .052,7),top ? rope : cord)
    }
  }
}

export function crossings(scene, { plaza,lookout,turn,walk,court }) {
  const rng = randomStream(762)
  bridge(scene,[605,363,1.97],[660,355,1.97],.733,.168,rng)
  bridge(scene,[782,609,0],[855,579,0],.798,.189,rng)
  bridge(scene,[896,437,plaza],[944,473,plaza],.768,.159,rng)
  bridge(scene,[1129,283,walk],[1197,321,walk],.746,.185,rng)
  stairs(scene,[982,592,0],[1048,519,plaza],5,1.26,rng)
  stairs(scene,[1212,459,plaza],[1264,400,2.32],5,1.14,rng)
  stairs(scene,[1264,400,2.32],[1298,371,turn],3,1.09,rng)
  stairs(scene,[1298,372,turn],[1255,319,walk],4,1.178,rng)
  stairs(scene,[1384,286,walk],[1414,241,court],4,1.66,rng)
  // A few isolated pavers survive in the grass past the ends of the paths.
  for (const [x,y,h,yaw,w,d] of [
    [1184,495,plaza,.73,.606,.46],[990,586,0,-.59,.582,.453],
    [1279,307,walk,.62,.635,.436],[533,370,1.97,-.7,.462,.372],
  ]) {
    scene.userData.surfaces?.push(rectangle(deck(x,y,h).setY(h+.091), w, d, yaw))
    box(scene,deck(x,y,h+.034),w,.114,d,steps[1],.041).rotation.y = yaw
  }
  ramp(scene,deck(1138,453,plaza+.056),deck(1175,380,lookout+.059),6,.874,1.099)
}

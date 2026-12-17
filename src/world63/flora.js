import * as T from 'three'
import { V, ground as originalGround, mesh, randomStream, tau } from './model.js'

const ivory = 0xfff9e9, marigold = 0xffca18, cyan = 0x31ccf1, pink = 0xff9f94
const leafColors = [0x91bb1c,0xb1c723,0x86af17,0x97bd23,0xbdcf2e,0x799c1b]

// Stems, folded blades, cupped petals and chipped stones share a
// vertex-colour mesh. A strip has three vertices across its central fold.
export function planting(scene, ground=originalGround) {
  const rng = randomStream(1789)
  const wide = ground !== originalGround
  const xyz = [], colors = [], faces = []
  const pick = list => list[Math.floor(rng(0,list.length))]
  const add = (point, color, light) => {
    xyz.push(point.x,point.y,point.z)
    colors.push(color.r*light,color.g*light,color.b*light)
  }
  function strip(rows, color, centerLight) {
    const start = xyz.length/3
    const col = new T.Color(color)
    for (const [j,[center,side,ridge,tint]] of rows.entries()) {
      add(center.clone().sub(side),col,tint)
      add(center.clone().add(ridge),col,tint*centerLight)
      add(center.clone().add(side),col,tint)
      if (!j) continue
      const a = start + 3*j
      faces.push(a-3,a-2,a,a,a-2,a+1,a-2,a-1,a+1,a+1,a-1,a+2)
    }
  }
  function bud(pos,rx,ry,rz,color,segments=7) {
    const start = xyz.length/3
    const tint = new T.Color(color)
    for (let j=0;j<=4;j++) {
      const a = j*Math.PI/4
      for (let i=0;i<segments;i++) {
        const u = i*tau/segments
        add(pos.clone().add(V(rx*Math.cos(u)*Math.sin(a),ry*Math.cos(a),rz*Math.sin(u)*Math.sin(a))),tint,1.08-.15*j)
        if (!j) continue
        const b = start + j*segments + i, c = start + j*segments + (i+1)%segments
        if (j>1) faces.push(b-segments,c-segments,c)
        if (j<4) faces.push(b-segments,c,b)
      }
    }
  }
  function blade(pos, angle, h, reach, w, color, droop) {
    const across = V(Math.cos(angle),0,-Math.sin(angle))
    const along = V(Math.sin(angle),0,Math.cos(angle))
    const rows = []
    const steps = h+reach>.19 ? 5 : 2
    for (let i=0; i<=steps; ++i) {
      const t = i/steps
      const q = pos.clone().addScaledVector(along,reach*Math.pow(t,1.57))
      q.y += h*t*(1+droop*(1-t))
      const span = w*(.061+Math.sin(Math.PI*(.182+.818*t))**.63)
      rows.push([q,across.clone().multiplyScalar(span),along.clone().multiplyScalar(span*.43),.35+.76*t])
    }
    strip(rows,color,1.18)
  }
  function tuft(pos, size, count=8, blue=false) {
    for (let j=0; j<count; ++j) {
      const a = tau*(j+rng(-.25,.25))/count
      const spread = rng(.23,.94)
      blade(pos,a,size*(1.18-spread*.85),size*spread,size*rng(.065,.119),
        blue ? pick([0x149877,0x33b685,0x1e9879]) : pick(leafColors),rng(.25,1.72))
    }
  }
  function flower(base, size, color, height) {
    const tilt = rng(-.42,.42)
    const slope = rng(.16,.6)
    const center = base.clone().add(V(tilt*height*.34,height,0))
    const stem = new T.Color(0x759617)
    const side = V(size*.061,0,0)
    strip([[base,side,V(0,0,.005),.65],[center,side,V(0,0,.005),1]],stem,1)
    if (height>.17) {
      for (const side of [-1,1]) {
        const leaf = base.clone().lerp(center,side<0?.34:.47)
        blade(leaf,side*1.43,height*.145,height*.234,size*.191,0x83aa22,.81)
      }
    }
    const petals = Math.floor(rng(5,8))
    for (let j=0;j<petals;j++) {
      const a = j*tau/petals + tilt*3
      const w = size*.28
      const across = V(Math.cos(a),0,-Math.sin(a)).applyAxisAngle(V(1,0,0),slope)
      const forward = V(Math.sin(a),0,Math.cos(a)).applyAxisAngle(V(1,0,0),slope)
      const rows = [[.12,.27],[.55,1],[.9,.77],[1,.14]].map(([d,f])=>{
        const q = center.clone().addScaledVector(forward,d*size)
        q.y += d*d*size*.26
        return [q, across.clone().multiplyScalar(w*f), V(0,w*.18,0), .82+d*.34]
      })
      strip(rows,color,1.04)
    }
    bud(center.clone().add(V(0,.097*size,.04*size)),.321*size,.224*size,.321*size,0xffb70a)
  }

  // Long paired blades curve out low at the sides of a clump. Shorter
  // leaves cross the roots and catch the light on their central folds.
  function fan(origin,size,random) {
    if (wide) size *= 1.22
    const palette = [0x90a514,0xe5e741,0xc8da26,0xacc429,0x859b12]
    for (let i=0;i<13;i++) {
      const angle = i*2.4+random(-.21,.21)
      const spread = (i+.4)/13
      const color = palette[i%palette.length]
      blade(origin,angle,size*(1.23-.89*spread),size*(.09+1.01*spread),
        size*random(.057,.102),color,.32+1.73*spread)
    }
  }

  function accents() {
    const heroTufts = [
      [788,696,0,.593],[666,649,0,.478],[477,580,0,.441],[279,609,0,.278],
      [118,670,0,.218],[267,813,0,.171],[544,765,0,.15],[335,606,0,.197],
      [490,449,.84,.489],[632,445,.84,.357],[698,439,.84,.35],[780,463,.84,.216],
      [483,371,1.52,.393],[406,377,1.52,.374,1],[590,357,1.52,.18],
      [480,225,2.99,.318],[648,228,2.99,.19],[1185,475,.18,.56],
      [1332,498,.18,.374],[1088,492,.18,.308,1],[1214,535,.18,.222],
      [1487,567,-1.95,.417],[1584,581,-1.95,.395],[958,312,1.94,.31],
      [1127,288,1.94,.294],[1199,308,1.94,.297],[1384,280,2.48,.278],
      [1253,167,3.68,.265],[1384,169,3.68,.274],[1208,832,-1.55,.217],
    ]
    heroTufts.push([285,829,0,.18], [411,890,0,.137], [500,879,0,.202],
      [573,758,0,.17], [751,700,0,.24], [764,692,0,.492], [650,647,0,.361],
      [288,685,0,.16], [104,674,0,.217], [407,591,0,.17],
      [1162,472,.18,.32], [1215,535,.18,.19], [1172,816,-1.55,.224],
      [625,448,.84,.238], [497,449,.84,.285], [402,375,1.52,.225,1])
    for (const [x,z,y,s,blue] of heroTufts) tuft(ground(x,z,y),s,9,blue)
    const fanRandom = randomStream(6749)
    for (const [x,z,y,size] of [
      [102,671,0,.324],[144,732,0,.238],[181,662,0,.247],[59,647,0,.272],
      [276,609,0,.323],[379,601,0,.238],[479,582,0,.395],
      [784,694,0,.62],[666,645,0,.436],[287,818,0,.218],
      [487,446,.84,.535],[631,441,.84,.353],[479,371,1.52,.326],
      [482,224,2.99,.292],[438,235,2.99,.151],[1151,816,-1.55,.362],
      [1213,836,-1.55,.265],[1255,815,-1.55,.361],[1186,476,.18,.488],
      [1329,499,.18,.35],[1386,277,2.48,.345],[1490,562,-1.95,.354],
      [288,721,0,.123],[486,766,0,.137],[555,763,0,.187],[511,767,0,.119],
      [582,755,0,.129],[608,742,0,.124],[354,604,0,.161],[448,778,0,.105],
      [1080,731,-1.55,.17],[1142,705,-1.55,.198],[1053,666,-1.55,.167],
      [1311,754,-1.55,.254],[1134,805,-1.55,.254],[1271,793,-1.55,.21],
      [211,660,0,.203],[109,714,0,.18],[152,647,0,.25],
      [448,584,0,.374],[642,637,0,.279],[686,637,0,.265],
      [498,448,.84,.39],[600,437,.84,.257],[705,435,.84,.336],
      [604,360,1.52,.205],[456,372,1.52,.285],[446,232,2.99,.211],
      [1099,784,-1.55,.206],[1284,792,-1.55,.23],[1093,491,.18,.223],
      [1192,241,2.48,.259],[1383,298,1.94,.292],[1247,297,1.94,.171],
    ]) fan(ground(x,z,y),size,fanRandom)
    const blooms = [
      [194,749,0,ivory,.145,.218],[217,700,0,ivory,.164,.29],[242,682,0,ivory,.099,.18],
      [184,674,0,cyan,.118,.212],[262,704,0,0xff9c35,.104,.19],[79,681,0,ivory,.085,.161],
      [245,663,0,ivory,.093,.18],[229,793,0,ivory,.068,.135],[346,921,0,cyan,.129,.177],
      [369,907,0,cyan,.076,.174],[566,826,0,ivory,.082,.153],[601,830,0,ivory,.081,.157],
      [675,742,0,ivory,.134,.231],[711,752,0,ivory,.078,.18],[791,719,0,pink,.12,.207],
      [780,679,0,pink,.115,.426],[670,641,0,cyan,.103,.443],[648,438,.84,cyan,.104,.431],
      [668,435,.84,ivory,.129,.48],[681,441,.84,pink,.077,.285],[748,462,.84,marigold,.104,.29],
      [790,475,.84,ivory,.08,.164],[408,373,1.52,cyan,.121,.382],[481,370,1.52,cyan,.12,.64],
      [438,385,1.52,ivory,.091,.148],[432,238,2.99,cyan,.081,.18],[649,231,2.99,ivory,.082,.166],
      [946,464,.935,pink,.086,.389],[946,465,.935,0xa46cdf,.052,.313],
      [1085,488,.18,marigold,.097,.321],[1092,494,.18,cyan,.104,.226],[1176,526,.18,ivory,.109,.203],
      [1212,536,.18,cyan,.074,.18],[1491,564,-1.95,pink,.076,.498],[1584,581,-1.95,marigold,.105,.53],
      [1012,696,-1.55,cyan,.141,.216],[964,706,-1.55,marigold,.097,.21],[953,722,-1.55,ivory,.108,.199],
      [1200,848,-1.55,cyan,.071,.131],[1200,302,1.94,cyan,.094,.258],[1258,168,3.68,marigold,.092,.21],
      [246,657,0,ivory,.072,.142],[314,896,0,marigold,.076,.125],
      [1138,773,-1.55,ivory,.073,.146],[972,713,-1.55,marigold,.089,.161],
      [1033,680,-1.55,ivory,.059,.124],[1171,524,.18,ivory,.071,.159],
      [1387,170,3.68,cyan,.124,.22],[1388,226,2.99,cyan,.102,.163],[1376,226,2.99,ivory,.078,.137],
    ]
    for (const [x,z,y,color,s,h] of blooms) {
      const p = ground(x,z,y)
      flower(p,s,color,h+.023)
      tuft(p,Math.min(h*.62,.16),4)
    }
  }

  const clearing = [
    [ground(524,726),.89], [ground(342,832,.018),.525], [ground(644,780,.007),.35],
  ]
  function gravel(p, size) {
    const start = xyz.length/3
    const color = new T.Color(pick([0xa06b41,0xc38c4e,0xe0ad66,0x9f683c,0xffdfa2]))
    const phase = rng(0,tau)
    const sides = 5
    const h = rng(.187,.352)*size
    add(p.clone().add(V(0,h,0)),color,1.16)
    for (let i=0; i<sides; ++i) {
      const angle = phase+tau*i/sides
      const r = size*rng(.8,1.29)
      const dx = r*1.26*Math.cos(angle), dz = r*.85*Math.sin(angle)
      add(p.clone().add(V(dx*.68, h*rng(.68,1), dz*.68)),color,.985)
      add(p.clone().add(V(dx,-.012,dz)),color,.56)
      const j = start+1+2*i, k = start+1+2*((i+1)%sides)
      faces.push(start,k,j, j,k,k+1, j,k+1,j+1)
    }
  }

  // Three triangles per small blade keep the larger clumps affordable.
  function grassSpray(p, size, direction, spread) {
    const col = new T.Color(pick([0x99b623,0xa7bb29,0xb1bc32,0x849d1e]))
    for (let j=0; j<5; j++) {
      const angle = direction + spread*(j/4-.5) + rng(-.21,.21)
      const along = V(Math.sin(angle),0,Math.cos(angle))
      const across = V(along.z,0,-along.x)
      const len = size*rng(.46,1.27)
      const foot = p.clone().addScaledVector(along,rng(.005,.025))
      const mid = foot.clone().addScaledVector(along,len*.41)
      const tip = foot.clone().addScaledVector(along,len)
      mid.y += len*.51
      tip.y += len*rng(.43,.64)
      const start = xyz.length/3
      for (const sign of [-1,1]) add(foot.clone().addScaledVector(across,sign*len*.09),col,.43)
      for (const sign of [-1,1]) add(mid.clone().addScaledVector(across,sign*len*.129),col,.89)
      add(tip,col,1.34)
      faces.push(start,start+1,start+2,start+2,start+1,start+3,start+2,start+3,start+4)
    }
  }

  function scatter(point, area, nearPath, index, height) {
    // At the margin, lean groups of blades down the distance gradient.
    if (index===0 || index===1 || index===5 || index===6) {
      for (let i=0; i<area*28; ++i) {
        const p = point(rng(.034,.966),rng(.034,.966))
        if (index===0 && clearing.some(([center,r]) => p.distanceTo(center)<r)) continue
        const d = nearPath(p)
        if (d<-.023) continue
        if (d<.126) {
          const dx = d-nearPath(p.clone().add(V(.03,0,0)))
          const dz = d-nearPath(p.clone().add(V(0,0,.03)))
          p.y = height(p)-.016
          grassSpray(p,rng(.067,.143),Math.atan2(dx,dz),2.2)
        } else if (rng()<.3) {
          p.y = height(p)-.012
          grassSpray(p,rng(.045,.103),rng(0,tau),4.8)
        }
      }
    }
    // Keep open stretches between clusters. Spend most of the blades
    // and small angular stones on the two shoulders of the winding path.
    for (let i=0; i<area*(index>=30 ? 8 : 24); ++i) {
      const p = point(rng(.04,.96),rng(.04,.96))
      if (index===0 && clearing.some(([center,r]) => p.distanceTo(center)<r)) continue
      const d = nearPath(p)
      p.y = height(p)
      if (d < -.09) {
        if (rng()<.365) {
          const size = rng(.013,index===0 ? .078 : .061)
          gravel(p,size)
          if (rng()<.58) {
            for (let j=0;j<3;j++) {
              const q = p.clone().add(V(rng(-.117,.117),0,rng(-.09,.09)))
              q.y = height(q)
              gravel(q,rng(.009,.025))
            }
          }
        }
      } else if (d<.124) {
        p.y -= .018
        tuft(p,rng(.06,.161),6)
      } else if (rng()<.195) {
        p.y -= .025
        tuft(p,rng(.076,.16),5)
      } else if (rng()<.031) {
        const s = rng(.022,.055)
        for (let j=0;j<3;j++) {
          const q = p.clone().add(V(rng(-.09,.09),0,rng(-.084,.084)))
          flower(q,s*rng(.6,1.15),pick([ivory,marigold,ivory]),s*rng(1.1,2))
        }
      }
    }
  }

  // The outer corners of the platforms run left -> front -> right.
  // Select a few joints for long shoots, then feather both exposed edges.
  const shoots = {
    0: [[.56,1.31],[1.67,.75],[1.92,1.08]],
    1: [[.21,1.21],[.82,.78]],
    2: [[.13,1.48],[.4,.72],[1.83,.84]],
    3: [[.83,1.36],[1.28,.75],[1.96,1.54]],
    5: [[.85,.64],[1.72,.51]],
    8: [[.52,.74]], 9: [[.78,.64]],
    11: [[.82,1.3],[1.21,1.06],[1.51,.68]],
    12: [[.34,.83]], 13: [[.32,1.16]],
    15: [[1.06,.94],[1.27,.77],[1.39,1.24]],
    17: [[1.41,.82]],
  }
  function rim(point, index, step, vines=shoots[index] || []) {
    if (wide && index===0) {
      vines = [[.53,.91],[.74,1.23],[.804,.61],[1.31,.72],[1.35,1.75],[1.38,1.1],[1.78,1.07]]
    }
    const local = randomStream(4391+index)
    const edge = t => t<=1 ? point(0,t) : point(t-1,1)
    const palette = [0x758f0b,0xaeaf1c,0x99b815,0x687f11,0x84a20e]
    const vine = [0x427317,0x5d9016,0x779f12,0x588407,0x85ac14]
    function hangingLeaf(base, tangent, out, h, w, lean, tint) {
      const rows = []
      for (const [t,span] of [[0,.105],[.29,1],[.665,.817],[1,.018]]) {
        const q = base.clone().addScaledVector(tangent,t*lean)
        q.y -= t*h
        q.addScaledVector(out,h*(.39*t+.12*Math.sin(t*Math.PI)))
        const dir = tangent.clone().multiplyScalar(w*span)
        dir.y += w*span*lean/h
        rows.push([q,dir,out.clone().multiplyScalar(w*span*.485),.61+.46*t])
      }
      strip(rows,tint,1.2)
    }
    for (let side=0;side<2;side++) {
      const tangent = edge(side+1).sub(edge(side))
      const length = tangent.length()
      tangent.normalize()
      const out = V(-tangent.z,0,tangent.x)
      for (let i=0;i<length*13;i++) {
        const p = edge(side+local(.025,.975))
        p.addScaledVector(out,wide ? local(.05,.095) : local(.021,.055))
        p.y -= local(.095,step*.87)
        const h = wide ? local(.071,.183) : local(.048,.135)
        hangingLeaf(p,tangent,out,h,h*local(.18,.45),local(-.045,.06),palette[Math.floor(local(0,5))])
      }
      for (const [s,drop] of vines) {
        if (Math.floor(s)!==side) continue
        const rows = []
        for (let i=0; i<=drop*14; ++i) {
          const t=i/(drop*14)
          const p = edge(s).addScaledVector(out,wide ? .132-.038*t : .083-.047*t)
            .addScaledVector(tangent,.078*Math.sin(t*7)+.072*t)
          p.y -= t*drop+.086
          rows.push([p,tangent.clone().multiplyScalar(.017),out.clone().multiplyScalar(.01),1])
          const h=(wide ? local(.141,.246) : local(.101,.213))*(1-.45*t)
          const lean=local(.074,.178)*(i%2?-1:1)
          hangingLeaf(p,tangent,out,h,h*.462,lean,vine[Math.floor(local(0,5))])
        }
        strip(rows,0x44541a,1)
      }
    }
  }

  function finish(start=true) {
    if (start) startFlowers()
    const geo = new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    const mat = new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.64})
    mat.onBeforeCompile = program => {
      program.fragmentShader = program.fragmentShader.replace('#include <opaque_fragment>', `
        outgoingLight += diffuseColor.rgb * vec3(.44,.46,.29);
        #include <opaque_fragment>
      `)
    }
    mesh(scene,geo,mat)
  }
  function startFlowers() {
    accents()
    // A few embedded chips in the bend, with matching fragments nearby.
    for (const [x,z,r] of [
      [309,727,.097],[405,775,.068],[468,817,.083],[397,858,.084],
      [376,692,.052],[472,639,.054],[500,649,.047],[432,794,.042],
    ]) {
      const p = ground(x,z)
      p.y = .039
      gravel(p,r)
      gravel(p.clone().add(V(.098,0,.061)),r*.34)
    }

  }
  function bank(point, seed) {
    rim(point,seed,.31)
    const local = randomStream(10479*seed)
    for (let i=0;i<4;i++) {
      const p = point(local(.17,.86),local(.25,.8))
      p.y -= .019
      grassSpray(p,local(.069,.134),local(0,tau),3.7)
    }
  }
  return { scatter, rim, bank, finish, tuft, flower }
}

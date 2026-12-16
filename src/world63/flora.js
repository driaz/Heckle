import * as T from 'three'
import { V, ground, mesh, randomStream, tau } from './model.js'

const ivory = 0xfff9e9, marigold = 0xffca18, cyan = 0x31ccf1, pink = 0xff9f94
const leafColors = [0x91bb1c,0xb1c723,0x86af17,0x97bd23,0xbdcf2e,0x799c1b]

// Stems, folded blades, cupped petals and small round stones share a
// vertex-colour mesh. A strip has three vertices across its central fold.
export function planting(scene) {
  const rng = randomStream(1789)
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
        faces.push(b-segments,c-segments,c, b-segments,c,b)
      }
    }
  }
  function blade(pos, angle, h, reach, w, color, droop) {
    const across = V(Math.cos(angle),0,-Math.sin(angle))
    const along = V(Math.sin(angle),0,Math.cos(angle))
    const rows = []
    for (let i=0; i<=5; ++i) {
      const t = i/5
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
      const rows = [[.12,.27],[.48,.89],[.73,1],[.934,.64],[1,.092]].map(([d,f])=>{
        const q = center.clone().addScaledVector(forward,d*size)
        q.y += d*d*size*.26
        return [q, across.clone().multiplyScalar(w*f), V(0,w*.18,0), .82+d*.34]
      })
      strip(rows,color,1.04)
    }
    bud(center.clone().add(V(0,.097*size,.04*size)),.321*size,.224*size,.321*size,0xffb70a)
  }

  function accents() {
    const heroTufts = [
      [788,696,0,.593],[666,649,0,.478],[477,580,0,.441],[279,609,0,.278],
      [118,670,0,.218],[267,813,0,.171],[542,760,0,.15],[335,606,0,.197],
      [490,449,.84,.489],[632,445,.84,.357],[698,439,.84,.35],[780,463,.84,.216],
      [483,371,1.52,.393],[406,377,1.52,.374,1],[590,357,1.52,.18],
      [480,225,2.99,.318],[648,228,2.99,.19],[1185,475,.18,.56],
      [1333,501,.18,.374],[1088,492,.18,.308,1],[1214,535,.18,.222],
      [1487,567,-1.95,.417],[1584,581,-1.95,.395],[958,312,1.94,.31],
      [1127,289,1.94,.294],[1199,308,1.94,.297],[1384,280,2.48,.278],
      [1253,171,3.68,.265],[1384,169,3.68,.274],[1208,832,-1.55,.217],
    ]
    heroTufts.push([285,829,0,.18], [411,890,0,.137], [500,879,0,.202],
      [572,754,0,.17], [751,700,0,.24], [764,692,0,.492], [650,647,0,.361],
      [288,685,0,.16], [104,674,0,.217], [407,591,0,.17],
      [1162,472,.18,.32], [1215,535,.18,.19], [1172,816,-1.55,.224],
      [625,448,.84,.238], [497,449,.84,.285], [402,375,1.52,.225,1])
    for (const [x,z,y,s,blue] of heroTufts) tuft(ground(x,z,y),s,9,blue)
    const blooms = [
      [194,749,0,ivory,.145,.218],[217,700,0,ivory,.164,.29],[242,682,0,ivory,.099,.18],
      [184,674,0,cyan,.118,.212],[262,704,0,0xff9c35,.104,.19],[79,681,0,ivory,.085,.161],
      [245,663,0,ivory,.093,.18],[229,793,0,ivory,.068,.135],[346,921,0,cyan,.129,.177],
      [369,907,0,cyan,.076,.174],[566,826,0,ivory,.082,.153],[607,837,0,ivory,.081,.157],
      [675,742,0,ivory,.134,.231],[711,752,0,ivory,.078,.18],[791,719,0,pink,.12,.207],
      [780,679,0,pink,.115,.426],[670,641,0,cyan,.103,.443],[648,438,.84,cyan,.104,.431],
      [668,435,.84,ivory,.129,.48],[681,441,.84,pink,.077,.285],[748,462,.84,marigold,.104,.29],
      [790,475,.84,ivory,.08,.164],[408,373,1.52,cyan,.121,.382],[481,370,1.52,cyan,.12,.64],
      [438,387,1.52,ivory,.091,.148],[432,238,2.99,cyan,.081,.18],[650,233,2.99,ivory,.082,.166],
      [946,464,.935,pink,.086,.389],[946,465,.935,0xa46cdf,.052,.313],
      [1085,488,.18,marigold,.097,.321],[1092,494,.18,cyan,.104,.226],[1174,530,.18,ivory,.109,.203],
      [1212,536,.18,cyan,.074,.18],[1491,564,-1.95,pink,.076,.498],[1584,581,-1.95,marigold,.105,.53],
      [1012,696,-1.55,cyan,.141,.216],[964,706,-1.55,marigold,.097,.21],[953,722,-1.55,ivory,.108,.199],
      [1200,848,-1.55,cyan,.071,.131],[1200,302,1.94,cyan,.094,.258],[1258,168,3.68,marigold,.092,.21],
      [246,657,0,ivory,.072,.142],[314,896,0,marigold,.076,.125],
      [1138,773,-1.55,ivory,.073,.146],[972,713,-1.55,marigold,.089,.161],
      [1033,680,-1.55,ivory,.059,.124],[1166,530,.18,ivory,.071,.159],
      [1389,172,3.68,cyan,.124,.22],[1398,226,2.99,cyan,.102,.163],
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
  function scatter(point, area, nearPath, index) {
    for (let i=0; i<area*18; ++i) {
      const p = point(rng(.036,.964),rng(.036,.964))
      if (index===0 && clearing.some(([center,r]) => p.distanceTo(center)<r)) continue
      p.y += .041
      const d = nearPath(p)
      if (d<-.035) {
        if (rng()<.45) {
          const s = rng(.009,.047)
          bud(p,s*1.37,s*.52,s,pick([0xad7740,0xe2b977,0x976330,0xe8d09f]),6)
        }
      } else if (rng()<.61) {
        const s = rng(.036,.127)
        tuft(p, s, Math.floor(rng(4,8)))
      } else if (rng()<.152) {
        const s = rng(.021,.051)
        for (let j=0;j<3;j++) {
          const q = p.clone().add(V(rng(-.09,.09),0,rng(-.084,.084)))
          flower(q,s* rng(.6,1.15),pick([ivory,marigold,ivory]),s*rng(1.1,2))
        }
      } else if (index<8 && rng()<.57) {
        const s = rng(.027,.061)
        bud(p,s*1.2,s*.42,s,pick([0x8e9e2d,0xc1c736,0xa5b230,0x9eb72a]),6)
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
    15: [[1.06,.94],[1.39,1.24]],
    17: [[1.41,.82]],
  }
  function rim(point, index, step) {
    const local = randomStream(4391+index)
    const edge = t => t<=1 ? point(0,t) : point(t-1,1)
    const palette = [0x758f0b,0xaeaf1c,0x99b815,0x687f11,0x84a20e]
    const vine = [0x427317,0x5d9016,0x779f12,0x588407,0x85ac14]
    function hangingLeaf(base, tangent, out, h, w, lean, tint) {
      const rows = []
      for (const [t,span] of [[0,.05],[.18,.78],[.42,1],[.74,.63],[1,.014]]) {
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
        p.addScaledVector(out,local(.021,.055))
        p.y -= local(.095,step*.87)
        const h = local(.048,.135)
        hangingLeaf(p,tangent,out,h,h*local(.18,.45),local(-.045,.06),palette[Math.floor(local(0,5))])
      }
      for (const [s,drop] of shoots[index] || []) {
        if (Math.floor(s)!==side) continue
        const rows = []
        for (let i=0; i<=drop*14; ++i) {
          const t=i/(drop*14)
          const p = edge(s).addScaledVector(out,.083-.047*t)
            .addScaledVector(tangent,.078*Math.sin(t*7)+.072*t)
          p.y -= t*drop+.086
          rows.push([p,tangent.clone().multiplyScalar(.017),out.clone().multiplyScalar(.01),1])
          const h=local(.101,.213)*(1-.45*t)
          const lean=local(.074,.178)*(i%2?-1:1)
          hangingLeaf(p,tangent,out,h,h*.462,lean,vine[Math.floor(local(0,5))])
        }
        strip(rows,0x44541a,1)
      }
    }
  }

  function finish() {
    accents()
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
  return { scatter, rim, finish }
}

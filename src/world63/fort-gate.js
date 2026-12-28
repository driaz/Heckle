import { AdditiveBlending, DoubleSide, MathUtils, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import { group, V } from './model.js'
import { movement } from './tuning.js'
import { slamDust } from './dust.js'

const ajar = .51

// One folded strip carries the star's warm colour down the gap and
// across the first few paving stones. Fade it as the real star appears.
function thresholdLight(parent) {
  const geo = new PlaneGeometry(1,1,1,2)
  for (let i=0;i<6;i++) {
    const row = Math.floor(i/2)
    geo.attributes.position.setXYZ(i,i%2-.5,row===0 ? 1.53 : .096,row===2 ? 1.55 : -.47)
  }
  const material = new ShaderMaterial({
    transparent:true, depthWrite:false, side:DoubleSide, forceSinglePass:true,
    blending:AdditiveBlending, uniforms:{strength:{value:1}},
    vertexShader:`
      varying vec2 v;
      void main(){
        v = uv;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float strength;
      varying vec2 v;
      void main(){
        float floorT = max(0.,1.-2.*v.y);
        float d = abs(v.x-.5)/(.076+.30*floorT);
        float beam = 1.-smoothstep(.37,1.12,d);
        float halo = exp(-1.4*d*d);
        float falloff = smoothstep(.0,.44,v.y)*(1.-smoothstep(.84,1.,v.y));
        vec3 gold = mix(vec3(1.4,.49,.055),vec3(2.6,1.55,.31),beam);
        gl_FragColor = vec4(gold,strength*falloff*(.36*beam+.49*halo)*(1.-.66*floorT));
      }`,
  })
  const light = new Mesh(geo,material)
  light.userData.dynamic = true
  light.name = 'Light through the gate'
  parent.add(light)
  return strength=>{
    material.uniforms.strength.value = strength
    light.visible = strength>0
  }
}

export function fortGate(parent,leaves,headroom) {
  const origin = parent.position
  const light = thresholdLight(parent)
  const dust = leaves.map(leaf=>{
    const base = group(parent,V(leaf.position.x*.74,.09,.025))
    base.scale.setScalar(.31)
    return slamDust(base,1,1.05)
  })
  let age
  function reset() {
    age = -1
    for (const [i,leaf] of leaves.entries()) leaf.rotation.y = i===0 ? ajar : -ajar
    light(1)
    for (const puff of dust) puff(-1)
  }
  reset()

  // Test the actual boots after the controller's slide, never the
  // speculative landing probes that run when buffering a jump.
  function update(p,dt) {
    if (age>=.55) return false
    const start = age<0
    if (start) {
      if (Math.abs(p.x-origin.x)>.48 || Math.abs(p.z-origin.z+.113)>.05+movement.bodyRadius ||
          p.y>origin.y+headroom-movement.bodyHeight || p.y<origin.y-.2) return false
      age = 0
    }
    age += dt
    light(1-MathUtils.smoothstep(age,0,.16))
    for (const [i,leaf] of leaves.entries()) {
      const u = Math.min(1,age/(.29+.025*i))
      const turn = 1-(1-u)**3+.036*Math.sin(Math.PI*MathUtils.smoothstep(u,.47,1))
      leaf.rotation.y = (i===0 ? 1 : -1)*MathUtils.lerp(ajar,Math.PI/2,turn)
      dust[i](age)
    }
    return start
  }
  function limitJump(previous,p,v) {
    const limit = origin.y+headroom-movement.bodyHeight
    if (v.y<=0 || previous.y>limit || p.y<=limit || Math.abs(p.x-origin.x)>.56 ||
        p.z>origin.z+.08 || p.z<origin.z-1.63) return
    p.y = limit
    v.y = 0
  }
  return {origin,update,reset,limitJump,get passable(){return age>=.13}}
}

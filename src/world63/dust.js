import * as T from 'three'
import { randomStream, tau } from './model.js'

const lifetime = .52

// The cube stays planted throughout recovery. Use the clip clock and a
// sibling of the skin so the dust follows neither the jump nor the squash.
export function slamDust(actor, width, outerRadius) {
  const random = randomStream(6352)
  const seeds = []
  // Angle, puff radius, vertical travel and lifetime. The second row fills
  // gaps in the first. A few grains travel higher on short ballistic arcs.
  function ring(count, size, lift, life) {
    for (let i=0;i<count;i++) {
      seeds.push(tau*(i+random(-.22,.22))/count,
        size*random(.73,1.15),lift*random(.63,1.25),life*random(.76,1))
    }
  }
  // Keep the same spacing between puffs as the ring expands farther.
  ring(24,.21,.25,1)
  ring(18,.12,.36,.91)
  ring(24,.027,.4,.72)

  const bounds = new T.Sphere(new T.Vector3(0,.2*width,0),(outerRadius+.2)*width)
  const { mesh, age } = dustBatch(seeds,bounds,{
    width:{ value:width }, outerRadius:{ value:outerRadius },
  },`
      uniform float age, width, outerRadius;
      attribute vec4 seed;
      varying vec2 point;
      varying float alpha, phase, grain;
      void main() {
        float t = clamp(age / seed.w, 0., 1.);
        float pop = 1. - pow(1.-t, 5.);
        grain = 1. - step(.05,seed.y);
        phase = seed.x*7. + t*1.6;
        float size = seed.y*(.35+.65*pop)*(1.-.34*t*t);
        float radius = mix(.39, outerRadius-seed.y*.78, pop);
        float rise = mix(1.-pow(1.-t,2.), 4.*t*(1.-t), grain);
        vec3 center = width*vec3(radius*cos(seed.x), .026+seed.z*rise, radius*sin(seed.x));
        vec4 eye = modelViewMatrix * vec4(center, 1.);
        point = position.xy*2.;
        eye.xy += point * vec2(1.,.84) * size * width * length(modelViewMatrix[0].xyz);
        gl_Position = projectionMatrix * eye;
        alpha = smoothstep(0.,.055,t)*(1.-smoothstep(.22,1.,t));
      }`)
  mesh.name = 'Slam dust'
  actor.add(mesh)
  return seconds => {
    mesh.visible = seconds >= 0 && seconds < lifetime
    age.value = seconds/lifetime
  }
}

// Tiny sheds puffs as his belly skids. Keep each release on the ground
// in the patrol group, independent of his animated skeleton and recovery.
export function slideDust(group, actor, duration) {
  const random = randomStream(6382)
  const seeds = []
  let end = 0
  const count = 24
  for (let i=0;i<count;i++) {
    const t = i/count
    const grain = i%3 === 1
    const start = duration*.95*t**1.25
    const size = (grain ? .018 : .132)*random(.8,1.13)*(1-.4*t)
    const life = random(.35,.51)*(1-.22*t)
    end = Math.max(end,start+life)
    seeds.push(start,size,random(.13,.25),life)
  }
  const bounds = new T.Sphere(new T.Vector3(0,.1,-.12),.8)
  const { mesh, age } = dustBatch(seeds,bounds,{},`
    uniform float age;
    attribute vec4 seed;
    attribute vec3 origin;
    varying vec2 point;
    varying float alpha, phase, grain;
    void main() {
      float t = clamp((age-seed.x)/seed.w,0.,1.);
      float drift = 1.-pow(1.-t,2.);
      grain = 1.-step(.025,seed.y);
      phase = seed.x*74.+t*2.;
      float rise = mix(drift,4.*t*(1.-t),grain);
      vec3 center = origin + vec3(.125*sin(seed.x*59.)*drift,
        .022+seed.z*rise,-(.25+seed.z*1.1)*drift);
      vec4 eye = modelViewMatrix * vec4(center,1.);
      point = position.xy*2.;
      eye.xy += point * vec2(1.12,.88) * seed.y * (.54+.62*drift);
      gl_Position = projectionMatrix * eye;
      alpha = smoothstep(0.,.10,t)*(1.-smoothstep(.32,1.,t));
    }`)
  // The path is nearly the same colour as the cube's dust on grass.
  mesh.material.defines = { SLIDE: 1 }
  const origins = new T.InstancedBufferAttribute(new Float32Array(count*3),3)
  origins.setUsage(T.DynamicDrawUsage)
  mesh.geometry.setAttribute('origin',origins)
  mesh.name = 'Slide dust'
  mesh.visible = false
  group.add(mesh)
  let emitted = 0
  return seconds => {
    mesh.visible = seconds >= 0 && seconds < end
    if (!mesh.visible) {
      emitted = 0
      return
    }
    if (!emitted) {
      mesh.position.copy(actor.position)
      mesh.rotation.y = actor.rotation.y
    }
    age.value = seconds
    while (emitted<count && seeds[4*emitted]<=seconds) {
      const a = actor.position, p = mesh.position
      const along = Math.hypot(a.x-p.x,a.z-p.z)
      origins.setXYZ(emitted,.09*Math.sin(emitted*2.4),a.y-p.y,along-.065)
      origins.needsUpdate = true
      emitted++
    }
  }
}

// Both effects share the same lit, scalloped dust sprites and small grains.
function dustBatch(seeds,bounds,uniforms,vertexShader) {
  const quad = new T.PlaneGeometry()
  const geometry = new T.InstancedBufferGeometry()
  geometry.setIndex(quad.index)
  geometry.setAttribute('position',quad.attributes.position)
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
  geometry.instanceCount = seeds.length/4
  geometry.boundingSphere = bounds
  const age = { value:0 }
  const material = new T.ShaderMaterial({
    uniforms: { age, ...uniforms },
    transparent:true, depthWrite:false,
    vertexShader,
    fragmentShader: `
      varying vec2 point;
      varying float alpha, phase, grain;
      void main() {
        float a = atan(point.y,point.x);
        float d = length(point) + .065*sin(5.*a+phase) + .04*cos(3.*a-phase);
        float cloud = 1. - smoothstep(.34,1.,d);
        float fleck = 1. - smoothstep(.58,.94,d);
        float light = smoothstep(-.75,.66,point.y-.22*point.x);
        #ifdef SLIDE
          vec3 tint = mix(vec3(.27,.13,.055),vec3(1.2,1.08,.82),light);
        #else
          vec3 tint = mix(vec3(.56,.355,.17),vec3(1.04,.88,.61),light);
        #endif
        gl_FragColor = vec4(tint,alpha*mix(.76*cloud,.92*fleck,grain));
      }`,
  })
  return { mesh:new T.Mesh(geometry,material), age }
}

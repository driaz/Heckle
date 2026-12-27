import * as T from 'three'
import { randomStream, tau } from './model.js'

const lifetime = .52
const outerRadius = 1.5 // cube widths

// The cube stays planted throughout recovery. Use the clip clock and a
// sibling of the skin so the dust follows neither the jump nor the squash.
export function slamDust(actor, width) {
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

  const quad = new T.PlaneGeometry()
  const geometry = new T.InstancedBufferGeometry()
  geometry.setIndex(quad.index)
  geometry.setAttribute('position',quad.attributes.position)
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
  geometry.instanceCount = seeds.length/4
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0,.2*width,0),(outerRadius+.2)*width)
  const age = { value:0 }
  const material = new T.ShaderMaterial({
    uniforms: { age, width:{ value:width }, outerRadius:{ value:outerRadius } },
    transparent:true, depthWrite:false,
    vertexShader: `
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
      }`,
    fragmentShader: `
      varying vec2 point;
      varying float alpha, phase, grain;
      void main() {
        float a = atan(point.y,point.x);
        float d = length(point) + .065*sin(5.*a+phase) + .04*cos(3.*a-phase);
        float cloud = 1. - smoothstep(.34,1.,d);
        float fleck = 1. - smoothstep(.58,.94,d);
        float light = smoothstep(-.75,.66,point.y-.22*point.x);
        vec3 tint = mix(vec3(.56,.355,.17),vec3(1.04,.88,.61),light);
        gl_FragColor = vec4(tint,alpha*mix(.76*cloud,.92*fleck,grain));
      }`,
  })
  const mesh = new T.Mesh(geometry,material)
  mesh.name = 'Slam dust'
  actor.add(mesh)
  return seconds => {
    mesh.visible = seconds >= 0 && seconds < lifetime
    age.value = seconds/lifetime
  }
}

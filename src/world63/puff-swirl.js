import * as T from 'three'
import { randomStream } from './model.js'

// Two broken curls around the roll axis open into a pair of trailing wisps.
// Each quad is either a soft tuft of lilac mist or a four-point glint.
export function puffSwirl(actor,root,height) {
  const random = randomStream(6359)
  const seeds = []
  for (const side of [-1,1]) {
    for (let i=0;i<24;i++) {
      seeds.push(i/24,side,random(-1,1),i%6===3 ? 1 : 0)
    }
  }
  const quad = new T.PlaneGeometry()
  const geometry = new T.InstancedBufferGeometry()
  geometry.setIndex(quad.index)
  geometry.setAttribute('position',quad.attributes.position)
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
  geometry.instanceCount = seeds.length/4
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0,.25,-.7),1.65)
  const uniforms = {
    angle:{ value:0 }, travel:{ value:0 }, fade:{ value:0 }, age:{ value:0 },
  }
  const material = new T.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    vertexShader: `
      uniform float angle, travel, fade, age;
      attribute vec4 seed;
      varying vec2 point;
      varying float glint, alpha;
      void main() {
        float u = seed.x;
        float side = seed.y;
        float jitter = seed.z;
        glint = seed.w;
        float phase = angle - 2.55*u + .10*jitter;
        float radius = .315 + .062*u + .034*jitter + .085*glint;
        vec3 orbit = side * vec3(.07 + .08*jitter, radius*cos(phase), radius*sin(phase));
        float twist = u*8. - age*10.;
        float width = .085 + .09*u + .07*jitter + .085*glint;
        vec3 trail = vec3(side*width*cos(twist), side*width*sin(twist)+.065*jitter,
          -.17 - u*min(travel,1.65));
        float release = smoothstep(0.,.42,travel);
        vec3 center = mix(orbit,trail,release);
        center.y += fade*(.22+.1*jitter);
        vec4 eye = modelViewMatrix*vec4(center,1.);
        point = position.xy*2.;
        float size = mix(.14+.028*jitter,.065+.022*sin(30.*age+jitter*8.),glint);
        eye.xy += point*size*(1.-.37*u+.25*fade);
        gl_Position = projectionMatrix*eye;
        alpha = mix(.53,1.,glint)*(1.-.82*u)*smoothstep(0.,.12,age)*(1.-fade);
      }`,
    fragmentShader: `
      varying vec2 point;
      varying float glint, alpha;
      void main() {
        float d = length(point);
        float mist = 1.-smoothstep(.04,1.,d);
        float star = 1.-smoothstep(.74,1.,dot(sqrt(abs(point)),vec2(1.)));
        vec3 lilac = mix(vec3(.38,.10,.82),vec3(1.18,.68,1.75),mist);
        gl_FragColor = vec4(mix(lilac,vec3(2.1,1.78,2.65),glint),alpha*mix(mist,star,glint));
      }`,
  })
  const mesh = new T.Mesh(geometry,material)
  mesh.name = 'Lilac swirl'
  mesh.visible = false
  mesh.scale.setScalar(1/actor.scale.x)
  actor.add(mesh)

  const anchor = new T.Vector3(), launch = new T.Vector3()
  const inverse = new T.Quaternion()
  let yaw
  return (dt,state) => {
    if (state==='spin' || state==='roll') {
      if (!mesh.visible) uniforms.age.value = 0
      mesh.visible = true
      yaw = actor.rotation.y
      anchor.copy(actor.position)
      uniforms.angle.value = root.rotation.x
      uniforms.fade.value = 0
      if (state==='spin') {
        // Remove the rotating pivot offset, leaving just the airborne lift.
        launch.copy(actor.position)
        anchor.y += root.position.y*actor.scale.y + .5*height*Math.cos(root.rotation.x)
        uniforms.travel.value = 0
      } else {
        anchor.y += .5*height
        uniforms.travel.value = Math.hypot(anchor.x-launch.x,anchor.z-launch.z)
      }
    } else {
      if (!mesh.visible) return
      uniforms.fade.value = Math.min(1,uniforms.fade.value+dt/.22)
      mesh.visible = uniforms.fade.value<1
    }
    // Leave the last wisp in place as Puffball recoils or turns away.
    uniforms.age.value += dt
    mesh.position.subVectors(anchor,actor.position)
      .applyQuaternion(inverse.copy(actor.quaternion).invert()).divide(actor.scale)
    mesh.rotation.y = yaw-actor.rotation.y
  }
}
